"""Briefing aggregation service for dashboard."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from src.core.supabase import get_supabase_admin_client
from src.services.calendar_service import CalendarService
from src.services.gmail_service import EmailService


class BriefingService:
    """Service for generating personalized morning briefings."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()
        self.email_service = EmailService(user_id)
        self.calendar_service = CalendarService(user_id)

    async def generate_briefing(self) -> Dict[str, Any]:
        """Generate a personalized morning briefing.

        Returns:
            Complete briefing data including emails, meetings, tasks
        """
        # Get email statistics
        email_stats = await self.email_service.get_email_stats()

        # Get today's meetings
        today_meetings = await self.calendar_service.get_today_events()

        # Get next meeting
        next_meeting = await self.calendar_service.get_next_meeting()

        # Get conflicts
        conflicts = await self.calendar_service.get_conflicts()

        # Get task counts
        task_stats = await self._get_task_stats()

        # Get urgent/focus emails
        focus_emails = await self._get_focus_emails(limit=5)

        # Get user preferences
        user_profile = await self._get_user_profile()

        return {
            "generated_at": datetime.utcnow().isoformat(),
            "greeting": self._generate_greeting(user_profile),
            "summary": self._generate_summary(
                email_stats, len(today_meetings), task_stats, len(conflicts)
            ),
            "email_stats": email_stats,
            "focus_emails": focus_emails,
            "today_meetings": [
                {
                    "id": m["id"],
                    "title": m["title"],
                    "start_time": m["start_time"],
                    "end_time": m["end_time"],
                    "is_all_day": m.get("is_all_day", False),
                    "meeting_link": m.get("meeting_link"),
                    "attendee_count": len(m.get("attendees", [])),
                    "has_conflict": m.get("has_conflict", False),
                }
                for m in today_meetings
            ],
            "next_meeting": next_meeting,
            "conflicts_count": len(conflicts),
            "conflicts": conflicts[:3],  # Show top 3 conflicts
            "task_stats": task_stats,
        }

    async def _get_task_stats(self) -> Dict[str, int]:
        """Get task statistics for the user.

        Returns:
            Dict with task counts
        """
        # Todo count
        todo = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "todo")
            .execute()
        )

        # In progress count
        in_progress = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "in_progress")
            .execute()
        )

        # Done today
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        done_today = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "done")
            .gte("completed_at", today_start.isoformat())
            .execute()
        )

        # Overdue
        now = datetime.utcnow().date()
        overdue = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .neq("status", "done")
            .lt("due_date", str(now))
            .execute()
        )

        # Delegated waiting
        waiting = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "waiting")
            .execute()
        )

        return {
            "todo_count": todo.count or 0,
            "in_progress_count": in_progress.count or 0,
            "done_today": done_today.count or 0,
            "overdue_count": overdue.count or 0,
            "delegated_waiting": waiting.count or 0,
        }

    async def _get_focus_emails(self, limit: int = 5) -> List[Dict[str, Any]]:
        """Get unread focus emails.

        Args:
            limit: Maximum emails to return

        Returns:
            List of focus email summaries
        """
        result = (
            self.supabase.table("emails")
            .select("id, gmail_id, from_address, from_name, subject, snippet, received_at")
            .eq("user_id", self.user_id)
            .eq("category", "FOCUS")
            .eq("is_read", False)
            .order("received_at", desc=True)
            .limit(limit)
            .execute()
        )

        return result.data or []

    async def _get_user_profile(self) -> Optional[Dict[str, Any]]:
        """Get user profile data.

        Returns:
            User profile or None
        """
        try:
            result = (
                self.supabase.table("user_profiles")
                .select("*")
                .eq("id", self.user_id)
                .maybe_single()
                .execute()
            )

            return result.data if result.data else None
        except Exception:
            # Profile doesn't exist yet, return None
            return None

    def _generate_greeting(self, profile: Optional[Dict[str, Any]]) -> str:
        """Generate personalized greeting.

        Args:
            profile: User profile data

        Returns:
            Greeting string
        """
        hour = datetime.utcnow().hour
        name = profile.get("display_name", "").split()[0] if profile else ""

        if hour < 12:
            time_greeting = "Good morning"
        elif hour < 17:
            time_greeting = "Good afternoon"
        else:
            time_greeting = "Good evening"

        if name:
            return f"{time_greeting}, {name}"
        return time_greeting

    def _generate_summary(
        self,
        email_stats: Dict[str, int],
        meeting_count: int,
        task_stats: Dict[str, int],
        conflict_count: int,
    ) -> str:
        """Generate a brief summary of the day.

        Returns:
            Summary string
        """
        parts = []

        # Email summary
        focus_count = email_stats.get("focus_count", 0)
        if focus_count > 0:
            parts.append(f"{focus_count} important email{'s' if focus_count > 1 else ''} need your attention")

        # Meeting summary
        if meeting_count > 0:
            parts.append(f"{meeting_count} meeting{'s' if meeting_count > 1 else ''} today")

        # Conflict warning
        if conflict_count > 0:
            parts.append(f"{conflict_count} scheduling conflict{'s' if conflict_count > 1 else ''}")

        # Task summary
        overdue = task_stats.get("overdue_count", 0)
        if overdue > 0:
            parts.append(f"{overdue} overdue task{'s' if overdue > 1 else ''}")

        if not parts:
            return "Your schedule looks clear. Time to focus on what matters!"

        return ". ".join(parts) + "."
