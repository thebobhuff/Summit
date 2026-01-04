"""Meeting-related Pydantic models."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import EmailStr, Field

from src.models.base import DatabaseModel, PaginatedResponse, SummitBaseModel


MeetingStatus = Literal["confirmed", "tentative", "cancelled"]
AttendeeResponse = Literal["accepted", "declined", "tentative", "needsAction"]


class Attendee(SummitBaseModel):
    """Meeting attendee."""

    email: EmailStr
    name: Optional[str] = None
    response: AttendeeResponse = "needsAction"
    is_organizer: bool = False


class Meeting(DatabaseModel):
    """Meeting entity from database."""

    user_id: UUID
    google_event_id: str
    calendar_id: str = "primary"
    title: str
    description: Optional[str] = None
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    start_time: datetime
    end_time: datetime
    is_all_day: bool = False
    attendees: List[Attendee] = Field(default_factory=list)
    organizer_email: Optional[str] = None
    status: MeetingStatus = "confirmed"
    has_conflict: bool = False
    dossier_generated_at: Optional[datetime] = None
    dossier_content: Optional[Dict[str, Any]] = None


class MeetingSummary(SummitBaseModel):
    """Summarized meeting for list views."""

    id: UUID
    google_event_id: str
    title: str
    start_time: datetime
    end_time: datetime
    is_all_day: bool
    attendee_count: int
    has_conflict: bool
    meeting_link: Optional[str]
    location: Optional[str]


class MeetingListResponse(PaginatedResponse):
    """Paginated list of meetings."""

    data: List[MeetingSummary]


class MeetingDetail(Meeting):
    """Detailed meeting view with dossier."""

    dossier: Optional["MeetingDossier"] = None


class MeetingDossier(SummitBaseModel):
    """AI-generated meeting preparation brief."""

    summary: str
    attendee_context: List[Dict[str, Any]]  # Recent interactions per attendee
    related_emails: List[UUID]  # Email IDs with relevant context
    talking_points: List[str]
    action_items_from_last_meeting: List[str]
    generated_at: datetime


class MeetingConflict(SummitBaseModel):
    """Detected meeting conflict."""

    meeting_id: UUID
    conflicting_with: UUID
    overlap_start: datetime
    overlap_end: datetime
    overlap_minutes: int


class CalendarDay(SummitBaseModel):
    """Day view for calendar."""

    date: str  # ISO date string
    meetings: List[MeetingSummary]
    has_conflicts: bool
    available_slots: List[Dict[str, datetime]]  # start, end pairs


class NextMeeting(SummitBaseModel):
    """Next upcoming meeting info for dashboard."""

    id: UUID
    title: str
    start_time: datetime
    minutes_until: int
    attendee_count: int
    meeting_link: Optional[str]
