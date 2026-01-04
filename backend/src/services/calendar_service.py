"""Calendar service for fetching events and detecting conflicts."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from src.core.supabase import get_supabase_admin_client
from src.services.google_workspace import CalendarService as GoogleCalendarService


class CalendarService:
    """Service for calendar operations and conflict detection."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.google_calendar = GoogleCalendarService(user_id)
        self.supabase = get_supabase_admin_client()

    async def fetch_events(
        self,
        time_min: Optional[datetime] = None,
        time_max: Optional[datetime] = None,
        calendar_id: str = "primary",
    ) -> List[Dict[str, Any]]:
        """Fetch calendar events from Google Calendar.

        Args:
            time_min: Start of time range
            time_max: End of time range
            calendar_id: Calendar ID

        Returns:
            List of processed event data
        """
        events = await self.google_calendar.list_events(
            time_min=time_min,
            time_max=time_max,
            calendar_id=calendar_id,
        )

        return [self._process_event(event, calendar_id) for event in events]

    def _process_event(self, event: Dict[str, Any], calendar_id: str) -> Dict[str, Any]:
        """Process a Google Calendar event into our format.

        Args:
            event: Google Calendar event data
            calendar_id: Calendar ID

        Returns:
            Processed event data
        """
        # Handle all-day events
        start = event.get("start", {})
        end = event.get("end", {})

        is_all_day = "date" in start
        if is_all_day:
            start_time = datetime.fromisoformat(start["date"])
            end_time = datetime.fromisoformat(end["date"])
        else:
            start_time = datetime.fromisoformat(
                start.get("dateTime", "").replace("Z", "+00:00")
            )
            end_time = datetime.fromisoformat(
                end.get("dateTime", "").replace("Z", "+00:00")
            )

        # Parse attendees
        attendees = []
        for att in event.get("attendees", []):
            attendees.append({
                "email": att.get("email"),
                "name": att.get("displayName"),
                "response": att.get("responseStatus", "needsAction"),
                "is_organizer": att.get("organizer", False),
            })

        # Get meeting link
        meeting_link = None
        if event.get("hangoutLink"):
            meeting_link = event["hangoutLink"]
        elif event.get("conferenceData", {}).get("entryPoints"):
            for entry in event["conferenceData"]["entryPoints"]:
                if entry.get("entryPointType") == "video":
                    meeting_link = entry.get("uri")
                    break

        return {
            "id": event["id"],  # Use google_event_id as temporary ID for frontend keys
            "google_event_id": event["id"],
            "user_id": self.user_id,
            "calendar_id": calendar_id,
            "title": event.get("summary", "Untitled"),
            "description": event.get("description"),
            "location": event.get("location"),
            "meeting_link": meeting_link,
            "start_time": start_time.isoformat(),
            "end_time": end_time.isoformat(),
            "is_all_day": is_all_day,
            "attendees": attendees,
            "organizer_email": event.get("organizer", {}).get("email"),
            "status": event.get("status", "confirmed"),
            "has_conflicts": False,  # Default for live fetch
        }

    async def sync_events(
        self,
        days_ahead: int = 14,
        days_back: int = 1,
    ) -> Dict[str, int]:
        """Sync calendar events to local database.

        Args:
            days_ahead: Number of days to sync forward
            days_back: Number of days to sync backward

        Returns:
            Stats about synced events
        """
        time_min = datetime.now(timezone.utc) - timedelta(days=days_back)
        time_max = datetime.now(timezone.utc) + timedelta(days=days_ahead)

        events = await self.fetch_events(time_min=time_min, time_max=time_max)

        inserted = 0
        updated = 0

        for event_data in events:
            # Check if event exists
            existing = (
                self.supabase.table("meetings")
                .select("id")
                .eq("user_id", self.user_id)
                .eq("google_event_id", event_data["google_event_id"])
                .execute()
            )

            event_data["user_id"] = self.user_id

            if existing.data:
                # Update existing
                self.supabase.table("meetings").update(event_data).eq(
                    "id", existing.data[0]["id"]
                ).execute()
                updated += 1
            else:
                # Insert new
                self.supabase.table("meetings").insert(event_data).execute()
                inserted += 1

        # Detect conflicts after sync
        await self.detect_conflicts()

        return {"inserted": inserted, "updated": updated, "total": len(events)}

    async def detect_conflicts(self) -> List[Dict[str, Any]]:
        """Detect scheduling conflicts in meetings.

        Returns:
            List of conflict pairs
        """
        # Get all non-all-day meetings for the next 14 days
        time_min = datetime.now(timezone.utc)
        time_max = time_min + timedelta(days=14)

        meetings = (
            self.supabase.table("meetings")
            .select("*")
            .eq("user_id", self.user_id)
            .eq("is_all_day", False)
            .neq("status", "cancelled")
            .gte("start_time", time_min.isoformat())
            .lte("start_time", time_max.isoformat())
            .order("start_time")
            .execute()
        )

        conflicts = []
        meetings_list = meetings.data or []

        # Reset all conflicts first
        self.supabase.table("meetings").update({"has_conflict": False}).eq(
            "user_id", self.user_id
        ).execute()

        # Check each pair
        for i, meeting1 in enumerate(meetings_list):
            start1 = datetime.fromisoformat(meeting1["start_time"].replace("Z", "+00:00"))
            end1 = datetime.fromisoformat(meeting1["end_time"].replace("Z", "+00:00"))

            for meeting2 in meetings_list[i + 1 :]:
                start2 = datetime.fromisoformat(meeting2["start_time"].replace("Z", "+00:00"))
                end2 = datetime.fromisoformat(meeting2["end_time"].replace("Z", "+00:00"))

                # Check for overlap
                if start1 < end2 and start2 < end1:
                    # Calculate overlap
                    overlap_start = max(start1, start2)
                    overlap_end = min(end1, end2)
                    overlap_minutes = (overlap_end - overlap_start).seconds // 60

                    conflicts.append({
                        "meeting_id": meeting1["id"],
                        "conflicting_with": meeting2["id"],
                        "overlap_start": overlap_start.isoformat(),
                        "overlap_end": overlap_end.isoformat(),
                        "overlap_minutes": overlap_minutes,
                    })

                    # Mark both as having conflicts
                    self.supabase.table("meetings").update({"has_conflict": True}).eq(
                        "id", meeting1["id"]
                    ).execute()
                    self.supabase.table("meetings").update({"has_conflict": True}).eq(
                        "id", meeting2["id"]
                    ).execute()

        return conflicts

    async def get_today_events(self) -> List[Dict[str, Any]]:
        """Get today's calendar events.

        Returns:
            List of today's meetings
        """
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timedelta(days=1)

        result = (
            self.supabase.table("meetings")
            .select("*")
            .eq("user_id", self.user_id)
            .gte("start_time", today_start.isoformat())
            .lt("start_time", today_end.isoformat())
            .neq("status", "cancelled")
            .order("start_time")
            .execute()
        )

        return result.data or []

    async def get_next_meeting(self) -> Optional[Dict[str, Any]]:
        """Get the next upcoming meeting.

        Returns:
            Next meeting data or None
        """
        now = datetime.now(timezone.utc)

        result = (
            self.supabase.table("meetings")
            .select("*")
            .eq("user_id", self.user_id)
            .gt("start_time", now.isoformat())
            .neq("status", "cancelled")
            .order("start_time")
            .limit(1)
            .execute()
        )

        if result.data:
            meeting = result.data[0]
            start_time = datetime.fromisoformat(meeting["start_time"].replace("Z", "+00:00"))
            meeting["minutes_until"] = int((start_time - now).total_seconds() / 60)
            meeting["attendee_count"] = len(meeting.get("attendees", []))
            return meeting

        return None

    async def get_conflicts(self) -> List[Dict[str, Any]]:
        """Get all meetings with conflicts.

        Returns:
            List of conflicting meetings
        """
        result = (
            self.supabase.table("meetings")
            .select("*")
            .eq("user_id", self.user_id)
            .eq("has_conflict", True)
            .neq("status", "cancelled")
            .gte("start_time", datetime.now(timezone.utc).isoformat())
            .order("start_time")
            .execute()
        )

        return result.data or []
