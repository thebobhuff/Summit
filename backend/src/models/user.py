"""User-related Pydantic models."""

from datetime import time
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import EmailStr, Field

from src.models.base import DatabaseModel, SummitBaseModel


TonePreference = Literal["professional", "friendly", "concise", "formal"]


class UserProfile(DatabaseModel):
    """User profile from database."""

    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    timezone: str = "UTC"
    work_hours_start: time = Field(default=time(9, 0))
    work_hours_end: time = Field(default=time(17, 0))
    tone_preference: TonePreference = "professional"
    vip_senders: List[str] = Field(default_factory=list)
    onboarding_completed: bool = False


class UserProfileUpdate(SummitBaseModel):
    """Request model for updating user profile."""

    display_name: Optional[str] = None
    timezone: Optional[str] = None
    work_hours_start: Optional[time] = None
    work_hours_end: Optional[time] = None
    tone_preference: Optional[TonePreference] = None
    vip_senders: Optional[List[str]] = None


class UserProfileResponse(SummitBaseModel):
    """Response model for user profile."""

    id: UUID
    email: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    timezone: str
    work_hours_start: time
    work_hours_end: time
    tone_preference: TonePreference
    vip_senders: List[str]
    onboarding_completed: bool


class UserToken(DatabaseModel):
    """OAuth token record."""

    user_id: UUID
    provider: str = "google"
    access_token: str
    refresh_token: str
    token_type: str = "Bearer"
    expires_at: str
    scopes: List[str]


class VIPSender(SummitBaseModel):
    """VIP sender entry."""

    email: EmailStr
    name: Optional[str] = None
