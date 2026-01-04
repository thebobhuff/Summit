"""Calendar synchronization background service."""

import asyncio
from datetime import datetime, timezone
from typing import Optional

from src.core.supabase import get_supabase_admin_client
from src.services.calendar_service import CalendarService


class CalendarSyncService:
    """Background service for calendar synchronization."""

    def __init__(self):
        self.supabase = get_supabase_admin_client()
        self._running = False

    async def sync_user_calendar(
        self,
        user_id: str,
        days_ahead: int = 14,
    ) -> dict:
        """Sync calendar for a specific user.

        Args:
            user_id: User's UUID
            days_ahead: Number of days to sync ahead

        Returns:
            Sync statistics
        """
        calendar_service = CalendarService(user_id)

        try:
            stats = await calendar_service.sync_events(days_ahead=days_ahead)

            return {
                "user_id": user_id,
                "success": True,
                **stats,
            }

        except Exception as e:
            return {
                "user_id": user_id,
                "success": False,
                "error": str(e),
            }

    async def sync_all_users(self) -> list:
        """Sync calendars for all active users.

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
            result = await self.sync_user_calendar(user_record["user_id"])
            results.append(result)

        return results

    async def run_periodic_sync(
        self,
        interval_minutes: int = 10,
    ):
        """Run periodic calendar sync for all users.

        Args:
            interval_minutes: Sync interval in minutes
        """
        self._running = True

        while self._running:
            try:
                await self.sync_all_users()
            except Exception as e:
                print(f"Periodic calendar sync error: {str(e)}")

            await asyncio.sleep(interval_minutes * 60)

    def stop(self):
        """Stop periodic sync."""
        self._running = False


# Singleton instance
_sync_service: Optional[CalendarSyncService] = None


def get_calendar_sync_service() -> CalendarSyncService:
    """Get or create calendar sync service instance."""
    global _sync_service
    if _sync_service is None:
        _sync_service = CalendarSyncService()
    return _sync_service
