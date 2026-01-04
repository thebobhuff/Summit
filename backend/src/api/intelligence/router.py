"""Intelligence API endpoints."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from src.core.auth import CurrentUser, get_current_user
from src.services.intelligence_service import IntelligenceService
from src.services.dossier_service import DossierService

router = APIRouter()


class CompetitorRequest(BaseModel):
    """Request model for competitor detection."""

    email_id: Optional[str] = None
    known_competitors: Optional[List[str]] = None


@router.get("/feed")
async def get_intelligence_feed(
    current_user: CurrentUser = Depends(get_current_user),
    limit: int = Query(default=20, le=50, ge=1),
) -> Dict[str, Any]:
    """Get personalized intelligence feed.

    Returns a curated feed of insights, news, and recommendations
    tailored to the user's work context.
    """
    try:
        service = IntelligenceService()
        feed = await service.get_intelligence_feed(
            user_id=current_user.id,
            limit=limit,
        )
        return {"success": True, "data": feed}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get intelligence feed: {str(e)}",
        )


@router.get("/dossier/{meeting_id}")
async def get_meeting_dossier(
    meeting_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    refresh: bool = Query(default=False),
) -> Dict[str, Any]:
    """Get dossier for a specific meeting.

    Generates a comprehensive dossier with attendee profiles,
    communication history, and suggested talking points.

    Args:
        meeting_id: ID of the meeting to generate dossier for
        refresh: Force regeneration even if cached version exists
    """
    try:
        service = DossierService()

        # Check for cached dossier unless refresh requested
        if not refresh:
            cached = await service.get_cached_dossier(
                user_id=current_user.id,
                meeting_id=meeting_id,
            )
            if cached:
                return {
                    "success": True,
                    "data": cached.get("content", {}),
                    "cached": True,
                    "generated_at": cached.get("generated_at"),
                }

        # Generate new dossier
        result = await service.generate_dossier(
            user_id=current_user.id,
            meeting_id=meeting_id,
        )

        if result.get("error"):
            raise HTTPException(
                status_code=404,
                detail=result.get("error", "Failed to generate dossier"),
            )

        return {
            "success": True,
            "data": result.get("dossier", {}),
            "meeting": result.get("meeting"),
            "cached": False,
            "generated_at": result.get("generated_at"),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate dossier: {str(e)}",
        )


@router.get("/quick-brief")
async def get_quick_brief(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get a quick 30-second briefing.

    Returns immediate priorities, upcoming meetings,
    and items needing attention.
    """
    try:
        service = IntelligenceService()
        brief = await service.get_quick_brief(user_id=current_user.id)
        return {"success": True, "data": brief}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate quick brief: {str(e)}",
        )


@router.post("/competitor-mentions")
async def detect_competitor_mentions(
    request: CompetitorRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Detect competitor mentions in emails.

    Analyzes emails for competitor mentions and market intelligence.
    Can analyze a specific email or recent emails.
    """
    try:
        service = IntelligenceService()
        result = await service.detect_competitor_mentions(
            user_id=current_user.id,
            email_id=request.email_id,
            known_competitors=request.known_competitors,
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to detect competitor mentions: {str(e)}",
        )


@router.get("/upcoming-dossiers")
async def get_upcoming_dossiers(
    current_user: CurrentUser = Depends(get_current_user),
    hours_ahead: int = Query(default=24, le=72, ge=1),
) -> Dict[str, Any]:
    """Get pre-generated dossiers for upcoming meetings.

    Returns dossiers for all meetings in the specified time window.
    Generates new dossiers if not already cached.
    """
    try:
        service = DossierService()
        dossiers = await service.generate_upcoming_dossiers(
            user_id=current_user.id,
            hours_ahead=hours_ahead,
        )

        return {
            "success": True,
            "data": {
                "dossiers": dossiers,
                "count": len(dossiers),
            },
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get upcoming dossiers: {str(e)}",
        )


@router.post("/dossier/{meeting_id}/schedule")
async def schedule_dossier_generation(
    meeting_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    minutes_before: int = Query(default=15, le=60, ge=5),
) -> Dict[str, Any]:
    """Schedule automatic dossier generation before a meeting.

    The dossier will be generated automatically before the meeting
    starts and be ready for review.
    """
    try:
        service = DossierService()
        success = await service.schedule_dossier_generation(
            user_id=current_user.id,
            meeting_id=meeting_id,
            minutes_before=minutes_before,
        )

        return {
            "success": success,
            "message": f"Dossier scheduled for {minutes_before} minutes before meeting" if success else "Failed to schedule dossier",
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to schedule dossier: {str(e)}",
        )
