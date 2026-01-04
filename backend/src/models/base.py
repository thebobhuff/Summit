"""Base Pydantic models for the Summit API."""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TimestampMixin(BaseModel):
    """Mixin for created_at and updated_at fields."""

    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class SummitBaseModel(BaseModel):
    """Base model with common configuration."""

    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
        use_enum_values=True,
    )


class DatabaseModel(SummitBaseModel, TimestampMixin):
    """Base model for database entities."""

    id: UUID


class APIResponse(SummitBaseModel):
    """Standard API response wrapper."""

    success: bool = True
    message: Optional[str] = None


class PaginatedResponse(APIResponse):
    """Paginated API response."""

    total: int
    page: int
    page_size: int
    total_pages: int


class ErrorResponse(SummitBaseModel):
    """Standard error response."""

    success: bool = False
    error: str
    detail: Optional[str] = None
