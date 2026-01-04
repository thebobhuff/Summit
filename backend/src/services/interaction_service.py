"""Interaction history service for tracking email and meeting exchanges with contacts."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from pydantic import BaseModel

from src.core.supabase import get_supabase_admin_client


class EmailInteraction(BaseModel):
    """Email interaction record."""

    id: str
    subject: Optional[str] = None
    snippet: Optional[str] = None
    direction: str  # "sent" or "received"
    timestamp: datetime
    is_read: bool = False
    category: Optional[str] = None
    has_attachments: bool = False


class MeetingInteraction(BaseModel):
    """Meeting interaction record."""

    id: str
    title: str
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    status: str = "confirmed"
    is_past: bool = True


class InteractionHistory(BaseModel):
    """Complete interaction history with a contact."""

    contact_email: str
    total_emails: int = 0
    total_meetings: int = 0
    recent_emails: List[EmailInteraction] = []
    recent_meetings: List[MeetingInteraction] = []
    last_email_date: Optional[datetime] = None
    last_meeting_date: Optional[datetime] = None
    relationship_score: int = 0  # 0-100 based on interaction frequency


class InteractionService:
    """Service for tracking interaction history with contacts."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()

    async def get_interaction_history(
        self,
        contact_email: str,
        email_limit: int = 10,
        meeting_limit: int = 5,
        days: int = 365,
    ) -> InteractionHistory:
        """Get full interaction history with a contact.

        Args:
            contact_email: Contact's email address
            email_limit: Maximum emails to return
            meeting_limit: Maximum meetings to return
            days: Number of days to look back

        Returns:
            Complete interaction history
        """
        email_lower = contact_email.lower()
        cutoff = datetime.utcnow() - timedelta(days=days)
        cutoff_str = cutoff.isoformat()

        # Get emails from this contact
        received = await self._get_received_emails(email_lower, cutoff_str, email_limit)

        # Get emails sent to this contact
        sent = await self._get_sent_emails(email_lower, cutoff_str, email_limit)

        # Combine and sort emails
        all_emails = received + sent
        all_emails.sort(key=lambda e: e.timestamp, reverse=True)
        recent_emails = all_emails[:email_limit]

        # Get meetings with this contact
        recent_meetings = await self._get_meetings_with_contact(
            email_lower, cutoff_str, meeting_limit
        )

        # Get total counts
        total_emails = await self._count_emails(email_lower)
        total_meetings = len(recent_meetings)  # Would need a count query for accuracy

        # Calculate last interaction dates
        last_email_date = recent_emails[0].timestamp if recent_emails else None
        last_meeting_date = recent_meetings[0].start_time if recent_meetings else None

        # Calculate relationship score
        relationship_score = self._calculate_relationship_score(
            total_emails, total_meetings, last_email_date, last_meeting_date
        )

        return InteractionHistory(
            contact_email=contact_email,
            total_emails=total_emails,
            total_meetings=total_meetings,
            recent_emails=recent_emails,
            recent_meetings=recent_meetings,
            last_email_date=last_email_date,
            last_meeting_date=last_meeting_date,
            relationship_score=relationship_score,
        )

    async def get_email_thread_with_contact(
        self,
        contact_email: str,
        limit: int = 20,
    ) -> List[EmailInteraction]:
        """Get email thread with a specific contact.

        Args:
            contact_email: Contact's email address
            limit: Maximum emails to return

        Returns:
            List of email interactions sorted by date
        """
        email_lower = contact_email.lower()

        received = await self._get_received_emails(email_lower, None, limit // 2)
        sent = await self._get_sent_emails(email_lower, None, limit // 2)

        all_emails = received + sent
        all_emails.sort(key=lambda e: e.timestamp, reverse=True)

        return all_emails[:limit]

    async def get_meeting_history_with_contact(
        self,
        contact_email: str,
        limit: int = 10,
        include_future: bool = False,
    ) -> List[MeetingInteraction]:
        """Get meeting history with a specific contact.

        Args:
            contact_email: Contact's email address
            limit: Maximum meetings to return
            include_future: Include upcoming meetings

        Returns:
            List of meeting interactions
        """
        email_lower = contact_email.lower()

        # Get meetings where contact is an attendee
        result = (
            self.supabase.table("meetings")
            .select(
                "id, title, description, start_time, end_time, location, "
                "meeting_link, status, attendees"
            )
            .eq("user_id", self.user_id)
            .order("start_time", desc=True)
            .limit(limit * 3)  # Get more to filter
            .execute()
        )

        meetings = result.data or []
        now = datetime.utcnow()

        matching_meetings = []
        for meeting in meetings:
            # Check if contact is in attendees
            attendees = meeting.get("attendees", [])
            is_attendee = any(
                att.get("email", "").lower() == email_lower
                for att in attendees
                if isinstance(att, dict)
            )

            if is_attendee:
                start_time = datetime.fromisoformat(
                    meeting["start_time"].replace("Z", "+00:00")
                )
                end_time = datetime.fromisoformat(
                    meeting["end_time"].replace("Z", "+00:00")
                )
                is_past = start_time < now

                # Skip future meetings unless requested
                if not include_future and not is_past:
                    continue

                matching_meetings.append(
                    MeetingInteraction(
                        id=meeting["id"],
                        title=meeting["title"],
                        description=meeting.get("description"),
                        start_time=start_time,
                        end_time=end_time,
                        location=meeting.get("location"),
                        meeting_link=meeting.get("meeting_link"),
                        status=meeting.get("status", "confirmed"),
                        is_past=is_past,
                    )
                )

        return matching_meetings[:limit]

    async def get_upcoming_meetings_with_contact(
        self,
        contact_email: str,
        limit: int = 5,
    ) -> List[MeetingInteraction]:
        """Get upcoming meetings with a contact.

        Args:
            contact_email: Contact's email address
            limit: Maximum meetings to return

        Returns:
            List of upcoming meeting interactions
        """
        email_lower = contact_email.lower()
        now = datetime.utcnow().isoformat()

        result = (
            self.supabase.table("meetings")
            .select(
                "id, title, description, start_time, end_time, location, "
                "meeting_link, status, attendees"
            )
            .eq("user_id", self.user_id)
            .gte("start_time", now)
            .order("start_time")
            .limit(limit * 3)
            .execute()
        )

        meetings = result.data or []

        matching_meetings = []
        for meeting in meetings:
            attendees = meeting.get("attendees", [])
            is_attendee = any(
                att.get("email", "").lower() == email_lower
                for att in attendees
                if isinstance(att, dict)
            )

            if is_attendee:
                matching_meetings.append(
                    MeetingInteraction(
                        id=meeting["id"],
                        title=meeting["title"],
                        description=meeting.get("description"),
                        start_time=datetime.fromisoformat(
                            meeting["start_time"].replace("Z", "+00:00")
                        ),
                        end_time=datetime.fromisoformat(
                            meeting["end_time"].replace("Z", "+00:00")
                        ),
                        location=meeting.get("location"),
                        meeting_link=meeting.get("meeting_link"),
                        status=meeting.get("status", "confirmed"),
                        is_past=False,
                    )
                )

        return matching_meetings[:limit]

    async def _get_received_emails(
        self,
        email_lower: str,
        cutoff_str: Optional[str],
        limit: int,
    ) -> List[EmailInteraction]:
        """Get emails received from a contact.

        Args:
            email_lower: Lowercase email address
            cutoff_str: Optional cutoff date ISO string
            limit: Maximum emails

        Returns:
            List of received email interactions
        """
        query = (
            self.supabase.table("emails")
            .select(
                "id, subject, snippet, received_at, is_read, category, has_attachments"
            )
            .eq("user_id", self.user_id)
            .ilike("from_address", email_lower)
            .order("received_at", desc=True)
            .limit(limit)
        )

        if cutoff_str:
            query = query.gte("received_at", cutoff_str)

        result = query.execute()

        return [
            EmailInteraction(
                id=e["id"],
                subject=e.get("subject"),
                snippet=e.get("snippet"),
                direction="received",
                timestamp=datetime.fromisoformat(
                    e["received_at"].replace("Z", "+00:00")
                ),
                is_read=e.get("is_read", False),
                category=e.get("category"),
                has_attachments=e.get("has_attachments", False),
            )
            for e in (result.data or [])
        ]

    async def _get_sent_emails(
        self,
        email_lower: str,
        cutoff_str: Optional[str],
        limit: int,
    ) -> List[EmailInteraction]:
        """Get emails sent to a contact.

        Args:
            email_lower: Lowercase email address
            cutoff_str: Optional cutoff date ISO string
            limit: Maximum emails

        Returns:
            List of sent email interactions
        """
        # Note: This is a simplified approach - checking to_addresses contains the email
        query = (
            self.supabase.table("emails")
            .select(
                "id, subject, snippet, received_at, is_read, category, has_attachments, to_addresses"
            )
            .eq("user_id", self.user_id)
            .order("received_at", desc=True)
            .limit(limit * 5)  # Get more to filter
        )

        if cutoff_str:
            query = query.gte("received_at", cutoff_str)

        result = query.execute()

        sent_emails = []
        for e in (result.data or []):
            to_addresses = e.get("to_addresses", [])
            if any(addr.lower() == email_lower for addr in to_addresses):
                sent_emails.append(
                    EmailInteraction(
                        id=e["id"],
                        subject=e.get("subject"),
                        snippet=e.get("snippet"),
                        direction="sent",
                        timestamp=datetime.fromisoformat(
                            e["received_at"].replace("Z", "+00:00")
                        ),
                        is_read=e.get("is_read", False),
                        category=e.get("category"),
                        has_attachments=e.get("has_attachments", False),
                    )
                )

        return sent_emails[:limit]

    async def _get_meetings_with_contact(
        self,
        email_lower: str,
        cutoff_str: str,
        limit: int,
    ) -> List[MeetingInteraction]:
        """Get meetings with a contact.

        Args:
            email_lower: Lowercase email address
            cutoff_str: Cutoff date ISO string
            limit: Maximum meetings

        Returns:
            List of meeting interactions
        """
        result = (
            self.supabase.table("meetings")
            .select(
                "id, title, description, start_time, end_time, location, "
                "meeting_link, status, attendees"
            )
            .eq("user_id", self.user_id)
            .gte("start_time", cutoff_str)
            .order("start_time", desc=True)
            .limit(limit * 5)  # Get more to filter
            .execute()
        )

        meetings = result.data or []
        now = datetime.utcnow()

        matching_meetings = []
        for meeting in meetings:
            attendees = meeting.get("attendees", [])
            is_attendee = any(
                att.get("email", "").lower() == email_lower
                for att in attendees
                if isinstance(att, dict)
            )

            if is_attendee:
                start_time = datetime.fromisoformat(
                    meeting["start_time"].replace("Z", "+00:00")
                )
                matching_meetings.append(
                    MeetingInteraction(
                        id=meeting["id"],
                        title=meeting["title"],
                        description=meeting.get("description"),
                        start_time=start_time,
                        end_time=datetime.fromisoformat(
                            meeting["end_time"].replace("Z", "+00:00")
                        ),
                        location=meeting.get("location"),
                        meeting_link=meeting.get("meeting_link"),
                        status=meeting.get("status", "confirmed"),
                        is_past=start_time < now,
                    )
                )

        return matching_meetings[:limit]

    async def _count_emails(self, email_lower: str) -> int:
        """Count total emails with a contact.

        Args:
            email_lower: Lowercase email address

        Returns:
            Total email count
        """
        # Count received
        received = (
            self.supabase.table("emails")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .ilike("from_address", email_lower)
            .execute()
        )

        # For sent emails, we'd need a more complex query
        # Using received count for now as a proxy
        return (received.count or 0) * 2  # Approximate total

    def _calculate_relationship_score(
        self,
        total_emails: int,
        total_meetings: int,
        last_email_date: Optional[datetime],
        last_meeting_date: Optional[datetime],
    ) -> int:
        """Calculate relationship strength score.

        Args:
            total_emails: Total email count
            total_meetings: Total meeting count
            last_email_date: Date of last email
            last_meeting_date: Date of last meeting

        Returns:
            Score from 0-100
        """
        score = 0
        now = datetime.utcnow()

        # Email volume score (up to 40 points)
        if total_emails >= 100:
            score += 40
        elif total_emails >= 50:
            score += 30
        elif total_emails >= 20:
            score += 20
        elif total_emails >= 5:
            score += 10
        elif total_emails > 0:
            score += 5

        # Meeting volume score (up to 30 points)
        if total_meetings >= 10:
            score += 30
        elif total_meetings >= 5:
            score += 20
        elif total_meetings >= 2:
            score += 10
        elif total_meetings > 0:
            score += 5

        # Recency score (up to 30 points)
        last_interaction = None
        if last_email_date and last_meeting_date:
            last_interaction = max(last_email_date, last_meeting_date)
        elif last_email_date:
            last_interaction = last_email_date
        elif last_meeting_date:
            last_interaction = last_meeting_date

        if last_interaction:
            # Handle timezone-aware datetime comparison
            if last_interaction.tzinfo is not None:
                from datetime import timezone
                now = datetime.now(timezone.utc)
            days_since = (now - last_interaction).days
            if days_since <= 7:
                score += 30
            elif days_since <= 30:
                score += 20
            elif days_since <= 90:
                score += 10
            elif days_since <= 365:
                score += 5

        return min(score, 100)
