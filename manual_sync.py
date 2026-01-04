"""Manually trigger sync bypassing auth."""

import sys
import os
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

import asyncio
from src.services.email_sync import EmailSyncService
from src.services.calendar_sync import CalendarSyncService

async def main():
    user_id = "0bde9dbb-1536-442e-8f91-36ae314f2d82"

    print(f"Syncing emails and calendar for user {user_id}...\n")

    # Sync emails
    print("1. Email Sync")
    print("-" * 50)
    email_sync = EmailSyncService()
    try:
        result = await email_sync.sync_user_emails(
            user_id=user_id,
            initial_sync=True,
            run_triage=True
        )
        print(f"Email sync result: {result}")
    except Exception as e:
        print(f"Email sync error: {e}")
        import traceback
        traceback.print_exc()

    # Sync calendar
    print("\n2. Calendar Sync")
    print("-" * 50)
    calendar_sync = CalendarSyncService()
    try:
        result = await calendar_sync.sync_user_calendar(user_id)
        print(f"Calendar sync result: {result}")
    except Exception as e:
        print(f"Calendar sync error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
