"""Service for generating meeting dossiers."""

import asyncio
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from uuid import uuid4

from src.core.supabase import get_supabase_client
from src.agents.intelligence.agent import DossierAgent


class DossierService:
    """Service for generating and managing meeting dossiers."""

    def __init__(self):
        """Initialize the dossier service."""
        self.supabase = get_supabase_client()
        self.agent = DossierAgent()

    async def generate_dossier(
        self,
        user_id: str,
        meeting_id: str,
    ) -> Dict[str, Any]:
        """Generate a dossier for a specific meeting.

        Args:
            user_id: User ID requesting the dossier
            meeting_id: Meeting ID to generate dossier for

        Returns:
            Generated dossier data
        """
        # Get meeting details
        meeting = await self._get_meeting(user_id, meeting_id)
        if not meeting:
            return {"error": "Meeting not found"}

        # Get attendee information
        attendees = await self._get_attendee_profiles(user_id, meeting)

        # Get communication history with attendees
        communication_history = await self._get_communication_history(
            user_id,
            [a.get("email") for a in attendees if a.get("email")]
        )

        # Get related documents
        related_documents = await self._get_related_documents(
            user_id,
            meeting.get("title", ""),
            [a.get("email") for a in attendees if a.get("email")]
        )

        # Generate dossier using AI
        dossier = await self.agent.generate_dossier(
            meeting_data=meeting,
            attendees_data=attendees,
            communication_history=communication_history,
            related_documents=related_documents,
        )

        # Store dossier
        dossier_record = {
            "id": str(uuid4()),
            "user_id": user_id,
            "meeting_id": meeting_id,
            "content": dossier,
            "generated_at": datetime.utcnow().isoformat(),
        }

        # Save to database (if table exists)
        try:
            self.supabase.table("dossiers").insert(dossier_record).execute()
        except Exception:
            pass  # Table may not exist yet

        return {
            "meeting": meeting,
            "dossier": dossier,
            "generated_at": dossier_record["generated_at"],
        }

    async def get_cached_dossier(
        self,
        user_id: str,
        meeting_id: str,
        max_age_minutes: int = 60,
    ) -> Optional[Dict[str, Any]]:
        """Get a cached dossier if it exists and is recent.

        Args:
            user_id: User ID
            meeting_id: Meeting ID
            max_age_minutes: Maximum age of cached dossier in minutes

        Returns:
            Cached dossier or None
        """
        try:
            cutoff = (datetime.utcnow() - timedelta(minutes=max_age_minutes)).isoformat()

            response = (
                self.supabase.table("dossiers")
                .select("*")
                .eq("user_id", user_id)
                .eq("meeting_id", meeting_id)
                .gte("generated_at", cutoff)
                .order("generated_at", desc=True)
                .limit(1)
                .execute()
            )

            if response.data:
                return response.data[0]
        except Exception:
            pass

        return None

    async def schedule_dossier_generation(
        self,
        user_id: str,
        meeting_id: str,
        minutes_before: int = 15,
    ) -> bool:
        """Schedule dossier generation before a meeting.

        Args:
            user_id: User ID
            meeting_id: Meeting ID
            minutes_before: Minutes before meeting to generate dossier

        Returns:
            True if scheduled successfully
        """
        # In a production system, this would use a task queue like Celery
        # For now, we'll just generate immediately if the meeting is soon
        meeting = await self._get_meeting(user_id, meeting_id)
        if not meeting:
            return False

        start_time = meeting.get("start_time")
        if not start_time:
            return False

        try:
            meeting_start = datetime.fromisoformat(start_time.replace("Z", "+00:00"))
            trigger_time = meeting_start - timedelta(minutes=minutes_before)

            if datetime.now(meeting_start.tzinfo) >= trigger_time:
                # Meeting is soon, generate now
                await self.generate_dossier(user_id, meeting_id)
                return True

            # In production: schedule task for trigger_time
            # For now, just return True to indicate it would be scheduled
            return True
        except Exception:
            return False

    async def generate_upcoming_dossiers(
        self,
        user_id: str,
        hours_ahead: int = 24,
    ) -> List[Dict[str, Any]]:
        """Pre-generate dossiers for upcoming meetings.

        Args:
            user_id: User ID
            hours_ahead: Hours ahead to look for meetings

        Returns:
            List of generated dossiers
        """
        # Get upcoming meetings
        now = datetime.utcnow()
        end_time = now + timedelta(hours=hours_ahead)

        try:
            response = (
                self.supabase.table("meetings")
                .select("*")
                .eq("user_id", user_id)
                .gte("start_time", now.isoformat())
                .lte("start_time", end_time.isoformat())
                .order("start_time")
                .execute()
            )

            meetings = response.data or []
        except Exception:
            meetings = []

        dossiers = []
        for meeting in meetings:
            # Check if we already have a recent dossier
            cached = await self.get_cached_dossier(user_id, meeting["id"])
            if cached:
                dossiers.append(cached)
                continue

            # Generate new dossier
            dossier = await self.generate_dossier(user_id, meeting["id"])
            if not dossier.get("error"):
                dossiers.append(dossier)

        return dossiers

    async def _get_meeting(
        self,
        user_id: str,
        meeting_id: str,
    ) -> Optional[Dict[str, Any]]:
        """Get meeting details."""
        try:
            response = (
                self.supabase.table("meetings")
                .select("*")
                .eq("user_id", user_id)
                .eq("id", meeting_id)
                .single()
                .execute()
            )
            return response.data
        except Exception:
            return None

    async def _get_attendee_profiles(
        self,
        user_id: str,
        meeting: Dict[str, Any],
    ) -> List[Dict[str, Any]]:
        """Get profiles of meeting attendees."""
        attendees = meeting.get("attendees", [])
        profiles = []

        for attendee in attendees:
            email = attendee if isinstance(attendee, str) else attendee.get("email")
            if not email:
                continue

            # Look up contact profile
            try:
                response = (
                    self.supabase.table("contacts")
                    .select("*")
                    .eq("user_id", user_id)
                    .eq("email", email)
                    .single()
                    .execute()
                )
                profile = response.data or {}
            except Exception:
                profile = {}

            profiles.append({
                "email": email,
                "name": profile.get("name") or attendee.get("name") if isinstance(attendee, dict) else None,
                "company": profile.get("company"),
                "role": profile.get("role"),
                "is_vip": profile.get("is_vip", False),
            })

        return profiles

    async def _get_communication_history(
        self,
        user_id: str,
        attendee_emails: List[str],
    ) -> List[Dict[str, Any]]:
        """Get recent email history with attendees."""
        if not attendee_emails:
            return []

        history = []
        for email in attendee_emails[:5]:  # Limit to 5 attendees
            try:
                response = (
                    self.supabase.table("emails")
                    .select("id, subject, snippet, from_address, received_at")
                    .eq("user_id", user_id)
                    .eq("from_address", email)
                    .order("received_at", desc=True)
                    .limit(5)
                    .execute()
                )

                for email_data in response.data or []:
                    history.append({
                        "date": email_data.get("received_at", ""),
                        "subject": email_data.get("subject", "(no subject)"),
                        "snippet": email_data.get("snippet", ""),
                        "direction": "received",
                    })
            except Exception:
                continue

        return sorted(history, key=lambda x: x.get("date", ""), reverse=True)[:10]

    async def _get_related_documents(
        self,
        user_id: str,
        meeting_title: str,
        attendee_emails: List[str],
    ) -> List[Dict[str, Any]]:
        """Get documents related to the meeting."""
        # This would integrate with DriveService in production
        try:
            # Search for documents mentioning meeting title keywords
            keywords = meeting_title.split()[:3]
            documents = []

            response = (
                self.supabase.table("documents")
                .select("*")
                .eq("user_id", user_id)
                .limit(10)
                .execute()
            )

            for doc in response.data or []:
                name = doc.get("name", "").lower()
                if any(kw.lower() in name for kw in keywords):
                    documents.append({
                        "id": doc.get("id"),
                        "name": doc.get("name"),
                        "type": doc.get("mime_type", "document"),
                        "web_view_link": doc.get("web_view_link"),
                    })

            return documents[:5]
        except Exception:
            return []
