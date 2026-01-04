"""Drive API endpoints for file suggestions and attachments."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from src.core.auth import CurrentUser, get_current_user
from src.services.drive_service import DriveFileService

router = APIRouter()


class SuggestAttachmentsRequest(BaseModel):
    """Request to suggest attachments for an email."""

    subject: str = ""
    body: str = ""
    max_suggestions: int = 5


class SearchFilesRequest(BaseModel):
    """Request to search Drive files."""

    query: str
    max_results: int = 10
    file_types: Optional[List[str]] = None


@router.post("/suggest")
async def suggest_attachments(
    request: SuggestAttachmentsRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Suggest files to attach based on email content.

    Args:
        request: Email subject and body to analyze
    """
    drive_service = DriveFileService(current_user.id)

    suggestions = await drive_service.suggest_attachments_for_email(
        email_subject=request.subject,
        email_body=request.body,
        max_suggestions=request.max_suggestions,
    )

    return {"success": True, "data": suggestions}


@router.post("/search")
async def search_files(
    request: SearchFilesRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Search for files in Google Drive.

    Args:
        request: Search query and filters
    """
    drive_service = DriveFileService(current_user.id)

    files = await drive_service.search_files(
        query=request.query,
        max_results=request.max_results,
        file_types=request.file_types,
    )

    return {"success": True, "data": files}


@router.get("/recent")
async def get_recent_files(
    max_results: int = Query(20, ge=1, le=50),
    days: int = Query(30, ge=7, le=90),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get recently modified files.

    Args:
        max_results: Maximum number of files to return
        days: Number of days to look back
    """
    drive_service = DriveFileService(current_user.id)

    files = await drive_service.get_recent_files(
        max_results=max_results,
        days=days,
    )

    return {"success": True, "data": files}


@router.get("/files/{file_id}")
async def get_file_details(
    file_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get detailed information about a file.

    Args:
        file_id: Google Drive file ID
    """
    drive_service = DriveFileService(current_user.id)

    file_data = await drive_service.get_file_details(file_id)

    if not file_data:
        return {"success": False, "error": "File not found"}

    return {"success": True, "data": file_data}


@router.get("/suggest-for-contact")
async def suggest_files_for_contact(
    email: str,
    max_suggestions: int = Query(5, ge=1, le=10),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Suggest files shared with or related to a contact.

    Args:
        email: Contact's email address
        max_suggestions: Maximum number of suggestions
    """
    drive_service = DriveFileService(current_user.id)

    files = await drive_service.suggest_attachments_for_contact(
        contact_email=email,
        max_suggestions=max_suggestions,
    )

    return {"success": True, "data": files}
