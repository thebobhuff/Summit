"""Admin endpoint to manually trigger sync."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.services.email_sync import get_email_sync_service
from src.services.calendar_sync import get_calendar_sync_service

router = APIRouter()


class SyncRequest(BaseModel):
    """Request to trigger sync for a user."""
    user_id: str
    initial_sync: bool = True


@router.post("/admin/trigger-sync")
async def trigger_sync(request: SyncRequest):
    """Manually trigger email and calendar sync for a user.

    This is useful for initial setup or debugging.
    """
    try:
        email_sync = get_email_sync_service()
        calendar_sync = get_calendar_sync_service()

        # Sync emails
        email_result = await email_sync.sync_user_emails(
            request.user_id,
            initial_sync=request.initial_sync,
            run_triage=True
        )

        # Sync calendar
        calendar_result = await calendar_sync.sync_user_calendar(request.user_id)

        return {
            "success": True,
            "message": "Sync triggered successfully",
            "results": {
                "email": email_result,
                "calendar": calendar_result
            }
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Sync failed: {str(e)}"
        )
