"""Email-related Pydantic models."""

from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import EmailStr, Field

from src.models.base import DatabaseModel, PaginatedResponse, SummitBaseModel


EmailCategory = Literal["FOCUS", "REVIEW", "JUNK"]


class Email(DatabaseModel):
    """Email entity from database."""

    user_id: UUID
    gmail_id: str
    thread_id: str
    from_address: str
    from_name: Optional[str] = None
    to_addresses: List[str]
    cc_addresses: List[str] = Field(default_factory=list)
    subject: Optional[str] = None
    snippet: Optional[str] = None
    body_text: Optional[str] = None
    body_html: Optional[str] = None
    received_at: datetime
    is_read: bool = False
    is_starred: bool = False
    is_archived: bool = False
    category: EmailCategory = "REVIEW"
    category_confidence: Optional[float] = None
    category_reasoning: Optional[str] = None
    labels: List[str] = Field(default_factory=list)
    has_attachments: bool = False
    attachment_count: int = 0


class EmailSummary(SummitBaseModel):
    """Summarized email for list views."""

    id: UUID
    gmail_id: str
    from_address: str
    from_name: Optional[str] = None
    subject: Optional[str] = None
    snippet: Optional[str] = None
    received_at: datetime
    is_read: bool
    is_starred: bool
    category: EmailCategory
    has_attachments: bool


class EmailListResponse(PaginatedResponse):
    """Paginated list of emails."""

    data: List[EmailSummary]


class EmailDetail(Email):
    """Detailed email view."""

    thread_emails: List["EmailSummary"] = Field(default_factory=list)


class EmailCategoryUpdate(SummitBaseModel):
    """Request to update email category (user correction)."""

    category: EmailCategory


class EmailFeedback(SummitBaseModel):
    """Email categorization feedback from user."""

    email_id: UUID
    original_category: EmailCategory
    corrected_category: EmailCategory


class EmailStats(SummitBaseModel):
    """Email statistics for dashboard."""

    total_unread: int
    focus_count: int
    review_count: int
    junk_count: int
    today_received: int


class EmailDraft(SummitBaseModel):
    """AI-generated email draft."""

    to: List[EmailStr]
    cc: Optional[List[EmailStr]] = None
    subject: str
    body: str
    in_reply_to: Optional[str] = None


class DraftRequest(SummitBaseModel):
    """Request for AI email draft."""

    context: str
    tone: Optional[str] = None
    reply_to_email_id: Optional[UUID] = None
