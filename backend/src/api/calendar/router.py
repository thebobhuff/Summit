"""Calendar API endpoints."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from src.core.auth import CurrentUser, get_current_user
from src.services.calendar_service import CalendarService

router = APIRouter()


@router.get("/events")
async def get_calendar_events(
    start_date: Optional[str] = Query(None, description="Start date (ISO format)"),
    end_date: Optional[str] = Query(None, description="End date (ISO format)"),
    days: int = Query(7, description="Number of days to fetch if no dates provided"),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get calendar events for a date range.

    Args:
        start_date: Start of date range (defaults to now)
        end_date: End of date range (defaults to start + days)
        days: Number of days to fetch if end_date not provided
    """
    try:
        calendar_service = CalendarService(current_user.id)

        # Parse dates
        if start_date:
            time_min = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
        else:
            time_min = datetime.utcnow()

        if end_date:
            time_max = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
        else:
            time_max = time_min + timedelta(days=days)

        events = await calendar_service.fetch_events(
            time_min=time_min,
            time_max=time_max,
        )

        return {
            "success": True,
            "data": events,
            "range": {
                "start": time_min.isoformat(),
                "end": time_max.isoformat(),
            },
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get events: {str(e)}",
        )


@router.get("/today")
async def get_today_events(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get today's calendar events."""
    try:
        calendar_service = CalendarService(current_user.id)
        events = await calendar_service.get_today_events()

        return {
            "success": True,
            "data": events,
            "date": datetime.utcnow().date().isoformat(),
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get today's events: {str(e)}",
        )


@router.get("/conflicts")
async def get_conflicts(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get all scheduling conflicts.

    Returns meetings that overlap with other meetings.
    """
    try:
        calendar_service = CalendarService(current_user.id)

        # First detect conflicts (updates database)
        conflicts = await calendar_service.detect_conflicts()

        # Get conflicting meetings
        conflicting_meetings = await calendar_service.get_conflicts()

        return {
            "success": True,
            "data": {
                "conflicts": conflicts,
                "meetings_with_conflicts": conflicting_meetings,
            },
            "count": len(conflicts),
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get conflicts: {str(e)}",
        )


@router.get("/meetings/{meeting_id}")
async def get_meeting(
    meeting_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get a specific meeting by ID."""
    try:
        from src.core.supabase import get_supabase_admin_client

        supabase = get_supabase_admin_client()

        result = (
            supabase.table("meetings")
            .select("*")
            .eq("id", meeting_id)
            .eq("user_id", current_user.id)
            .single()
            .execute()
        )

        if not result.data:
            raise HTTPException(status_code=404, detail="Meeting not found")

        return {"success": True, "data": result.data}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get meeting: {str(e)}",
        )


@router.post("/sync")
async def sync_calendar(
    days_ahead: int = Query(14, description="Days to sync ahead"),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Manually trigger calendar sync."""
    try:
        calendar_service = CalendarService(current_user.id)
        stats = await calendar_service.sync_events(days_ahead=days_ahead)

        return {
            "success": True,
            "data": stats,
            "message": f"Synced {stats['total']} events",
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to sync calendar: {str(e)}",
        )
