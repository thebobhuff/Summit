"""Briefing API endpoints."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from src.core.auth import CurrentUser, get_current_user
from src.services.briefing_service import BriefingService
from src.services.calendar_service import CalendarService
from src.services.email_sync import get_email_sync_service
from src.services.calendar_sync import get_calendar_sync_service

router = APIRouter()


@router.get("/today")
async def get_today_briefing(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get today's personalized briefing.

    Returns comprehensive dashboard data including:
    - Email statistics and focus emails
    - Today's meetings with conflict info
    - Next upcoming meeting with countdown
    - Task statistics
    - Personalized greeting and summary
    """
    try:
        briefing_service = BriefingService(current_user.id)
        briefing = await briefing_service.generate_briefing()
        return {"success": True, "data": briefing}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate briefing: {str(e)}",
        )


@router.get("/next-meeting")
async def get_next_meeting(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get the next upcoming meeting.

    Returns:
        Next meeting with countdown timer, attendees, and meeting link
    """
    try:
        calendar_service = CalendarService(current_user.id)
        next_meeting = await calendar_service.get_next_meeting()

        if not next_meeting:
            return {"success": True, "data": None, "message": "No upcoming meetings"}

        return {"success": True, "data": next_meeting}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get next meeting: {str(e)}",
        )


@router.post("/refresh")
async def refresh_briefing(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Force refresh briefing data by syncing emails and calendar.

    This triggers an immediate sync of both emails and calendar
    for the current user, then returns updated briefing data.
    """
    try:
        # Sync emails
        email_sync = get_email_sync_service()
        email_result = await email_sync.sync_user_emails(current_user.id)

        # Sync calendar
        calendar_sync = get_calendar_sync_service()
        calendar_result = await calendar_sync.sync_user_calendar(current_user.id)

        # Generate fresh briefing
        briefing_service = BriefingService(current_user.id)
        briefing = await briefing_service.generate_briefing()

        return {
            "success": True,
            "data": briefing,
            "sync_stats": {
                "email": email_result,
                "calendar": calendar_result,
            },
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to refresh briefing: {str(e)}",
        )
