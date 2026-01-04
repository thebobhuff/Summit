"""Google OAuth initiation endpoint."""

import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse
from google_auth_oauthlib.flow import Flow
from pydantic import BaseModel

from src.core.config import get_settings

router = APIRouter()

# Google may return equivalent scopes in a different representation (e.g. OIDC
# `email`/`profile` vs `userinfo.email`/`userinfo.profile`). Relaxing this check
# prevents oauthlib from raising on benign scope-string differences.
os.environ.setdefault("OAUTHLIB_RELAX_TOKEN_SCOPE", "1")

# OAuth scopes required for Summit
GOOGLE_SCOPES = [
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/userinfo.profile",
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/drive.readonly",
]


class GoogleAuthURL(BaseModel):
    """Response with Google OAuth URL."""

    url: str


def get_google_flow() -> Flow:
    """Create Google OAuth flow."""
    settings = get_settings()

    # Create OAuth flow from client config
    client_config = {
        "web": {
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [settings.google_redirect_uri],
        }
    }

    flow = Flow.from_client_config(
        client_config,
        scopes=GOOGLE_SCOPES,
        redirect_uri=settings.google_redirect_uri,
    )

    return flow


@router.get("/google", response_model=GoogleAuthURL)
async def initiate_google_oauth():
    """Generate Google OAuth authorization URL.

    Returns:
        GoogleAuthURL with the authorization URL to redirect user to
    """
    try:
        flow = get_google_flow()

        # Generate authorization URL
        authorization_url, state = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
        )

        return GoogleAuthURL(url=authorization_url)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to initiate OAuth: {str(e)}",
        )


@router.get("/google/redirect")
async def redirect_to_google():
    """Redirect user to Google OAuth page.

    This endpoint directly redirects to Google's OAuth consent screen.
    Use this for server-side redirects.
    """
    try:
        flow = get_google_flow()

        authorization_url, state = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
        )

        return RedirectResponse(url=authorization_url)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to initiate OAuth: {str(e)}",
        )
