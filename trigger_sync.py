"""Trigger initial email and calendar sync for a user."""

import asyncio
import sys
import os

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from src.services.email_sync import EmailSyncService
from src.services.calendar_sync import CalendarSyncService

async def trigger_sync():
    """Trigger sync for user."""
    user_id = "0bde9dbb-1536-442e-8f91-36ae314f2d82"

    print(f"Starting sync for user {user_id}...")

    # Sync emails
    print("\n1. Syncing emails...")
    email_sync = EmailSyncService()
    email_result = await email_sync.sync_user_emails(
        user_id=user_id,
        initial_sync=True,  # Initial sync - get last 30 days
        run_triage=True     # Run AI categorization
    )
    print(f"Email sync result: {email_result}")

    # Sync calendar
    print("\n2. Syncing calendar...")
    calendar_sync = CalendarSyncService()
    calendar_result = await calendar_sync.sync_user_calendar(user_id=user_id)
    print(f"Calendar sync result: {calendar_result}")

    print("\n✓ Sync completed!")

if __name__ == "__main__":
    asyncio.run(trigger_sync())
