"""Email synchronization background service."""

import asyncio
from datetime import datetime, timezone
from typing import Optional

from src.core.config import get_settings
from src.core.supabase import get_supabase_admin_client
from src.services.gmail_service import EmailService


class EmailSyncService:
    """Background service for email synchronization."""

    def __init__(self):
        self.settings = get_settings()
        self.supabase = get_supabase_admin_client()
        self._running = False

    async def sync_user_emails(
        self,
        user_id: str,
        initial_sync: bool = False,
        run_triage: bool = True,
    ) -> dict:
        """Sync emails for a specific user.

        Args:
            user_id: User's UUID
            initial_sync: If True, sync more days back
            run_triage: If True, run AI triage on new emails

        Returns:
            Sync statistics
        """
        email_service = EmailService(user_id)

        days_back = (
            self.settings.email_initial_sync_days if initial_sync else 1
        )

        try:
            stats = await email_service.sync_emails(
                days_back=days_back,
                max_emails=500 if initial_sync else 100,
            )

            # Run triage on newly synced emails without categories
            triage_stats = {"triaged": 0}
            if run_triage and stats.get("inserted", 0) > 0:
                triage_stats = await self._run_triage_on_new_emails(user_id)

            # Update user profile with last sync time
            self.supabase.table("user_profiles").update(
                {"updated_at": datetime.now(timezone.utc).isoformat()}
            ).eq("id", user_id).execute()

            return {
                "user_id": user_id,
                "success": True,
                **stats,
                "triage": triage_stats,
            }

        except Exception as e:
            return {
                "user_id": user_id,
                "success": False,
                "error": str(e),
            }

    async def _run_triage_on_new_emails(self, user_id: str) -> dict:
        """Run triage on emails without categories.

        Args:
            user_id: User's UUID

        Returns:
            Triage statistics
        """
        try:
            from src.services.triage_service import TriageService

            # Get uncategorized emails
            uncategorized = (
                self.supabase.table("emails")
                .select("id")
                .eq("user_id", user_id)
                .is_("category_confidence", "null")
                .limit(50)  # Process in batches
                .execute()
            )

            if not uncategorized.data:
                return {"triaged": 0}

            email_ids = [e["id"] for e in uncategorized.data]

            # Run triage
            triage_service = TriageService(user_id)
            stats = await triage_service.batch_categorize_and_update(email_ids)

            return {"triaged": stats.get("processed", 0), **stats}

        except Exception as e:
            print(f"Triage error for user {user_id}: {str(e)}")
            return {"triaged": 0, "error": str(e)}

    async def sync_all_users(self) -> list:
        """Sync emails for all active users.

        Returns:
            List of sync results per user
        """
        # Get all users with valid tokens
        users = (
            self.supabase.table("user_tokens")
            .select("user_id")
            .eq("provider", "google")
            .execute()
        )

        results = []
        for user_record in users.data or []:
            result = await self.sync_user_emails(user_record["user_id"])
            results.append(result)

        return results

    async def run_periodic_sync(
        self,
        interval_minutes: int = 5,
    ):
        """Run periodic email sync for all users.

        Args:
            interval_minutes: Sync interval in minutes
        """
        self._running = True

        while self._running:
            try:
                await self.sync_all_users()
            except Exception as e:
                print(f"Periodic sync error: {str(e)}")

            await asyncio.sleep(interval_minutes * 60)

    def stop(self):
        """Stop periodic sync."""
        self._running = False


# Singleton instance
_sync_service: Optional[EmailSyncService] = None


def get_email_sync_service() -> EmailSyncService:
    """Get or create email sync service instance."""
    global _sync_service
    if _sync_service is None:
        _sync_service = EmailSyncService()
    return _sync_service
