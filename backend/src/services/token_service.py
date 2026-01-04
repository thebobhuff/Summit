"""Token storage and refresh service."""

from datetime import datetime, timedelta
from typing import List, Optional

from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build

from src.core.config import get_settings
from src.core.supabase import get_supabase_admin_client


class TokenService:
    """Service for managing OAuth tokens."""

    def __init__(self):
        self.supabase = get_supabase_admin_client()
        self.settings = get_settings()

    async def store_tokens(
        self,
        user_id: str,
        access_token: str,
        refresh_token: Optional[str],
        expires_at: datetime,
        scopes: List[str],
        provider: str = "google",
    ) -> dict:
        """Store or update OAuth tokens for a user.

        Args:
            user_id: User's UUID
            access_token: OAuth access token
            refresh_token: OAuth refresh token (may be None on refresh)
            expires_at: Token expiration datetime
            scopes: List of granted OAuth scopes
            provider: OAuth provider name

        Returns:
            The stored token record
        """
        # Check if token record exists
        existing = (
            self.supabase.table("user_tokens")
            .select("*")
            .eq("user_id", user_id)
            .eq("provider", provider)
            .execute()
        )

        token_data = {
            "user_id": user_id,
            "provider": provider,
            "access_token": access_token,
            "expires_at": expires_at.isoformat(),
            "scopes": scopes,
            "updated_at": datetime.utcnow().isoformat(),
        }

        # Only update refresh_token if provided (Google doesn't always return it)
        if refresh_token:
            token_data["refresh_token"] = refresh_token

        if existing.data:
            # Update existing record
            result = (
                self.supabase.table("user_tokens")
                .update(token_data)
                .eq("user_id", user_id)
                .eq("provider", provider)
                .execute()
            )
        else:
            # Insert new record
            if not refresh_token:
                raise ValueError("Refresh token required for new token record")
            result = self.supabase.table("user_tokens").insert(token_data).execute()

        return result.data[0] if result.data else None

    async def get_tokens(
        self,
        user_id: str,
        provider: str = "google",
    ) -> Optional[dict]:
        """Get stored tokens for a user.

        Args:
            user_id: User's UUID
            provider: OAuth provider name

        Returns:
            Token record or None if not found
        """
        result = (
            self.supabase.table("user_tokens")
            .select("*")
            .eq("user_id", user_id)
            .eq("provider", provider)
            .single()
            .execute()
        )

        return result.data if result.data else None

    async def get_valid_access_token(
        self,
        user_id: str,
        provider: str = "google",
    ) -> Optional[str]:
        """Get a valid access token, refreshing if necessary.

        Args:
            user_id: User's UUID
            provider: OAuth provider name

        Returns:
            Valid access token or None if refresh failed
        """
        tokens = await self.get_tokens(user_id, provider)
        if not tokens:
            return None

        expires_at = datetime.fromisoformat(tokens["expires_at"].replace("Z", "+00:00"))

        # If token expires within 5 minutes, refresh it
        if expires_at <= datetime.utcnow() + timedelta(minutes=5):
            tokens = await self.refresh_tokens(user_id, provider)
            if not tokens:
                return None

        return tokens["access_token"]

    async def refresh_tokens(
        self,
        user_id: str,
        provider: str = "google",
    ) -> Optional[dict]:
        """Refresh expired OAuth tokens.

        Args:
            user_id: User's UUID
            provider: OAuth provider name

        Returns:
            Updated token record or None if refresh failed
        """
        tokens = await self.get_tokens(user_id, provider)
        if not tokens or not tokens.get("refresh_token"):
            return None

        if provider == "google":
            return await self._refresh_google_tokens(user_id, tokens)

        return None

    async def _refresh_google_tokens(
        self,
        user_id: str,
        tokens: dict,
    ) -> Optional[dict]:
        """Refresh Google OAuth tokens.

        Args:
            user_id: User's UUID
            tokens: Current token record

        Returns:
            Updated token record or None if refresh failed
        """
        try:
            credentials = Credentials(
                token=tokens["access_token"],
                refresh_token=tokens["refresh_token"],
                token_uri="https://oauth2.googleapis.com/token",
                client_id=self.settings.google_client_id,
                client_secret=self.settings.google_client_secret,
                scopes=tokens["scopes"],
            )

            # Force refresh
            from google.auth.transport.requests import Request

            credentials.refresh(Request())

            # Store updated tokens
            return await self.store_tokens(
                user_id=user_id,
                access_token=credentials.token,
                refresh_token=credentials.refresh_token,
                expires_at=credentials.expiry,
                scopes=list(credentials.scopes) if credentials.scopes else tokens["scopes"],
            )

        except Exception as e:
            print(f"Failed to refresh Google tokens: {str(e)}")
            return None

    async def delete_tokens(
        self,
        user_id: str,
        provider: str = "google",
    ) -> bool:
        """Delete tokens for a user (on logout/revoke).

        Args:
            user_id: User's UUID
            provider: OAuth provider name

        Returns:
            True if deleted successfully
        """
        result = (
            self.supabase.table("user_tokens")
            .delete()
            .eq("user_id", user_id)
            .eq("provider", provider)
            .execute()
        )

        return bool(result.data)

    def get_google_credentials(self, tokens: dict) -> Credentials:
        """Create Google Credentials object from stored tokens.

        Args:
            tokens: Token record from database

        Returns:
            Google Credentials object for API calls
        """
        return Credentials(
            token=tokens["access_token"],
            refresh_token=tokens["refresh_token"],
            token_uri="https://oauth2.googleapis.com/token",
            client_id=self.settings.google_client_id,
            client_secret=self.settings.google_client_secret,
            scopes=tokens["scopes"],
        )
