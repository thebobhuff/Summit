"""Supabase client wrapper for database operations."""

from functools import lru_cache
from typing import Optional

from supabase import Client, create_client

from src.core.config import get_settings


@lru_cache()
def get_supabase_client() -> Client:
    """Get cached Supabase client using anon key (for RLS)."""
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_anon_key)


@lru_cache()
def get_supabase_admin_client() -> Client:
    """Get cached Supabase admin client using service role key (bypasses RLS)."""
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


def get_user_client(access_token: str) -> Client:
    """Get Supabase client authenticated as a specific user.

    Args:
        access_token: The user's JWT access token from Supabase Auth

    Returns:
        Supabase client that respects RLS for the authenticated user
    """
    settings = get_settings()
    client = create_client(settings.supabase_url, settings.supabase_anon_key)
    client.auth.set_session(access_token, "")
    return client


class SupabaseService:
    """Service class for common Supabase operations."""

    def __init__(self, client: Optional[Client] = None):
        """Initialize with optional client, defaults to admin client."""
        self._client = client or get_supabase_admin_client()

    @property
    def client(self) -> Client:
        """Get the Supabase client."""
        return self._client

    async def get_user_profile(self, user_id: str) -> Optional[dict]:
        """Fetch user profile by ID."""
        try:
            response = self._client.table("user_profiles").select("*").eq("id", user_id).maybe_single().execute()
            return response.data if response.data else None
        except Exception:
            return None

    async def update_user_profile(self, user_id: str, data: dict) -> Optional[dict]:
        """Update user profile."""
        response = self._client.table("user_profiles").update(data).eq("id", user_id).execute()
        return response.data[0] if response.data else None
