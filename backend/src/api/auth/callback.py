"""Google OAuth callback handler."""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from src.api.auth.google import GOOGLE_SCOPES, get_google_flow
from src.core.config import get_settings
from src.core.supabase import get_supabase_admin_client
from src.services.token_service import TokenService
from src.services.email_sync import get_email_sync_service
from src.services.calendar_sync import get_calendar_sync_service

router = APIRouter()


class TokenResponse(BaseModel):
    """OAuth tokens response."""

    access_token: str
    refresh_token: Optional[str] = None
    expires_in: int
    token_type: str = "Bearer"


class CallbackResult(BaseModel):
    """OAuth callback result."""

    success: bool
    message: str
    redirect_url: Optional[str] = None


@router.get("/callback")
async def google_oauth_callback(
    code: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
):
    """Handle Google OAuth callback.

    This endpoint is called by Google after user grants/denies consent.
    It exchanges the authorization code for tokens and stores them securely.

    Args:
        code: Authorization code from Google
        error: Error message if user denied consent
        state: State parameter for CSRF protection

    Returns:
        Redirect to frontend with result
    """
    settings = get_settings()
    frontend_url = settings.cors_origins_list[0] if settings.cors_origins_list else "http://localhost:3000"

    # Handle error cases
    if error:
        return RedirectResponse(
            url=f"{frontend_url}/login?error={error}",
            status_code=302,
        )

    if not code:
        return RedirectResponse(
            url=f"{frontend_url}/login?error=no_code",
            status_code=302,
        )

    try:
        # Exchange authorization code for tokens
        flow = get_google_flow()
        flow.fetch_token(code=code)

        credentials = flow.credentials

        # Get user info from Google
        import httpx

        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {credentials.token}"},
            )
            response.raise_for_status()
            user_info = response.json()

        # Create or get user in Supabase
        supabase = get_supabase_admin_client()

        # Check if user exists
        user_email = user_info.get("email")
        if not user_email:
            raise HTTPException(status_code=400, detail="No email in Google response")

        # Try to get existing user or create new one
        auth_response = supabase.auth.admin.list_users()

        # supabase-py may return a response object with `users`, `data`, or a raw list
        users = None
        if hasattr(auth_response, "users"):
            users = auth_response.users
        elif hasattr(auth_response, "data"):
            users = auth_response.data
        elif isinstance(auth_response, dict):
            users = auth_response.get("users") or auth_response.get("data")
        else:
            users = auth_response

        if users is None:
            users = []

        existing_user = next(
            (u for u in users if getattr(u, "email", None) == user_email or (isinstance(u, dict) and u.get("email") == user_email)),
            None,
        )

        if existing_user:
            user_id = getattr(existing_user, "id", None) or (existing_user.get("id") if isinstance(existing_user, dict) else None)
        else:
            # Create new user via Supabase Auth
            new_user = supabase.auth.admin.create_user({
                "email": user_email,
                "email_confirm": True,
                "user_metadata": {
                    "full_name": user_info.get("name"),
                    "avatar_url": user_info.get("picture"),
                    "provider": "google",
                },
            })
            created_user = getattr(new_user, "user", None) or getattr(new_user, "data", None) or new_user
            if isinstance(created_user, dict):
                user_id = created_user.get("id")
            else:
                user_id = getattr(created_user, "id", None)

        if not user_id:
            raise HTTPException(status_code=500, detail="Failed to resolve Supabase user id")

        # Store OAuth tokens
        token_service = TokenService()
        await token_service.store_tokens(
            user_id=user_id,
            access_token=credentials.token,
            refresh_token=credentials.refresh_token,
            expires_at=credentials.expiry,
            scopes=list(credentials.scopes) if credentials.scopes else GOOGLE_SCOPES,
        )

        # Trigger initial sync in background (don't wait for it)
        try:
            import asyncio
            async def initial_sync():
                """Background task for initial sync."""
                try:
                    email_sync = get_email_sync_service()
                    calendar_sync = get_calendar_sync_service()

                    # Sync emails (initial sync with last 30 days)
                    await email_sync.sync_user_emails(user_id, initial_sync=True, run_triage=True)

                    # Sync calendar
                    await calendar_sync.sync_user_calendar(user_id)

                    print(f"Initial sync completed for user {user_id}")
                except Exception as e:
                    print(f"Initial sync error for user {user_id}: {e}")

            # Start sync in background
            asyncio.create_task(initial_sync())
        except Exception as e:
            print(f"Failed to start background sync: {e}")

        # Generate session for frontend
        session_response = supabase.auth.admin.generate_link({
            "type": "magiclink",
            "email": user_email,
            "options": {
                "redirect_to": f"{frontend_url}/callback?success=true"
            }
        })

        # Extract action link
        action_link = None
        if hasattr(session_response, "properties"):
            props = session_response.properties
            if hasattr(props, "action_link"):
                action_link = props.action_link
            elif isinstance(props, dict):
                action_link = props.get("action_link")
        
        if not action_link and hasattr(session_response, "action_link"):
             action_link = session_response.action_link

        if not action_link:
             # Fallback if we can't get the link (shouldn't happen with correct setup)
             print("Warning: Could not extract action_link from generate_link response")
             return RedirectResponse(
                url=f"{frontend_url}/callback?success=true",
                status_code=302,
            )

        # Redirect to the magic link which will log the user in and then redirect to frontend
        return RedirectResponse(
            url=action_link,
            status_code=302,
        )

    except HTTPException:
        raise
    except Exception as e:
        err_str = str(e)
        print(f"OAuth callback error: {err_str}")

        # Common setup issue: Supabase schema is missing required tables.
        # PostgREST reports this as PGRST205 "Could not find the table ... in the schema cache".
        if ("PGRST205" in err_str) and ("user_tokens" in err_str):
            return RedirectResponse(
                url=f"{frontend_url}/login?error=setup_required&missing=user_tokens",
                status_code=302,
            )

        return RedirectResponse(
            url=f"{frontend_url}/login?error=auth_failed",
            status_code=302,
        )
