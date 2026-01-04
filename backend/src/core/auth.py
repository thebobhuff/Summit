"""JWT authentication middleware for FastAPI."""

from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from src.core.supabase import get_supabase_admin_client


class CurrentUser(BaseModel):
    """Authenticated user information."""

    id: str
    email: Optional[str] = None


security = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> CurrentUser:
    """Validate JWT and return current user.

    Args:
        request: FastAPI request object
        credentials: Bearer token credentials

    Returns:
        CurrentUser with validated user info

    Raises:
        HTTPException: If token is invalid or missing
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    try:
        # Use Supabase client to verify the token directly
        supabase = get_supabase_admin_client()
        user_response = supabase.auth.get_user(token)

        if user_response and user_response.user:
            return CurrentUser(
                id=user_response.user.id,
                email=user_response.user.email,
            )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token - user not found",
        )

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Could not validate credentials: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> Optional[CurrentUser]:
    """Get current user if authenticated, None otherwise.

    Useful for endpoints that work with or without auth.
    """
    if credentials is None:
        return None

    try:
        return await get_current_user(credentials=credentials, request=None)
    except HTTPException:
        return None
