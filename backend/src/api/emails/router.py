"""Email API endpoints."""

from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from src.core.auth import CurrentUser, get_current_user
from src.core.supabase import get_supabase_admin_client
from src.services.feedback_service import FeedbackService
from src.services.triage_service import TriageService
from src.services.drafting_service import DraftingService

router = APIRouter()


class EmailCategoryUpdate(BaseModel):
    """Request to update email category."""

    category: Literal["FOCUS", "REVIEW", "JUNK"]


class VIPSenderRequest(BaseModel):
    """Request to add/remove VIP sender."""

    email: str


class DraftRequest(BaseModel):
    """Request to generate email draft."""

    command: str


class DraftRefineRequest(BaseModel):
    """Request to refine a draft."""

    feedback: str


class DraftToneRequest(BaseModel):
    """Request to adjust draft tone."""

    tone: Literal["formal", "casual", "shorter", "longer", "urgent"]


class DraftSaveRequest(BaseModel):
    """Request to save draft manually."""

    subject: str
    body: str


@router.get("")
async def list_emails(
    category: Optional[Literal["FOCUS", "REVIEW", "JUNK"]] = Query(None),
    is_read: Optional[bool] = Query(None),
    is_starred: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """List emails with optional filtering.

    Args:
        category: Filter by category (FOCUS, REVIEW, JUNK)
        is_read: Filter by read status
        is_starred: Filter by starred status
        search: Search in subject and snippet
        page: Page number (1-indexed)
        page_size: Items per page
    """
    supabase = get_supabase_admin_client()

    # Build query
    query = (
        supabase.table("emails")
        .select(
            "id, gmail_id, from_address, from_name, subject, snippet, "
            "received_at, is_read, is_starred, category, category_confidence, "
            "has_attachments, labels",
            count="exact",
        )
        .eq("user_id", current_user.id)
    )

    # Apply filters
    if category:
        query = query.eq("category", category)

    if is_read is not None:
        query = query.eq("is_read", is_read)

    if is_starred is not None:
        query = query.eq("is_starred", is_starred)

    if search:
        query = query.or_(f"subject.ilike.%{search}%,snippet.ilike.%{search}%")

    # Pagination
    offset = (page - 1) * page_size
    query = query.order("received_at", desc=True).range(offset, offset + page_size - 1)

    result = query.execute()

    total = result.count or 0
    total_pages = (total + page_size - 1) // page_size

    return {
        "success": True,
        "data": result.data or [],
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": total_pages,
        },
    }


@router.get("/stats")
async def get_email_stats(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get email statistics by category."""
    supabase = get_supabase_admin_client()

    # Get counts by category
    focus = (
        supabase.table("emails")
        .select("id", count="exact")
        .eq("user_id", current_user.id)
        .eq("category", "FOCUS")
        .eq("is_read", False)
        .execute()
    )

    review = (
        supabase.table("emails")
        .select("id", count="exact")
        .eq("user_id", current_user.id)
        .eq("category", "REVIEW")
        .eq("is_read", False)
        .execute()
    )

    junk = (
        supabase.table("emails")
        .select("id", count="exact")
        .eq("user_id", current_user.id)
        .eq("category", "JUNK")
        .eq("is_read", False)
        .execute()
    )

    total_unread = (
        supabase.table("emails")
        .select("id", count="exact")
        .eq("user_id", current_user.id)
        .eq("is_read", False)
        .execute()
    )

    return {
        "success": True,
        "data": {
            "focus_unread": focus.count or 0,
            "review_unread": review.count or 0,
            "junk_unread": junk.count or 0,
            "total_unread": total_unread.count or 0,
        },
    }


@router.get("/{email_id}")
async def get_email(
    email_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get a specific email by ID."""
    supabase = get_supabase_admin_client()

    result = (
        supabase.table("emails")
        .select("*")
        .eq("id", email_id)
        .eq("user_id", current_user.id)
        .single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Email not found")

    # Mark as read
    supabase.table("emails").update({"is_read": True}).eq("id", email_id).execute()

    return {"success": True, "data": result.data}


@router.patch("/{email_id}")
async def update_email(
    email_id: str,
    update: EmailCategoryUpdate,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Update email category (user correction).

    This records the correction for learning and updates the email.
    """
    supabase = get_supabase_admin_client()

    # Get current email
    email_result = (
        supabase.table("emails")
        .select("id, category")
        .eq("id", email_id)
        .eq("user_id", current_user.id)
        .single()
        .execute()
    )

    if not email_result.data:
        raise HTTPException(status_code=404, detail="Email not found")

    original_category = email_result.data.get("category")

    # Record feedback if category changed
    if original_category and original_category != update.category:
        feedback_service = FeedbackService(current_user.id)
        await feedback_service.record_category_correction(
            email_id=email_id,
            original_category=original_category,
            corrected_category=update.category,
        )

    # Update email
    update_result = (
        supabase.table("emails")
        .update({
            "category": update.category,
            "category_confidence": 1.0,  # User correction is 100% confident
            "category_reasoning": "User correction",
        })
        .eq("id", email_id)
        .execute()
    )

    return {
        "success": True,
        "data": update_result.data[0] if update_result.data else None,
        "feedback_recorded": original_category != update.category,
    }


@router.post("/{email_id}/star")
async def toggle_star(
    email_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Toggle email starred status."""
    supabase = get_supabase_admin_client()

    # Get current status
    email_result = (
        supabase.table("emails")
        .select("id, is_starred")
        .eq("id", email_id)
        .eq("user_id", current_user.id)
        .single()
        .execute()
    )

    if not email_result.data:
        raise HTTPException(status_code=404, detail="Email not found")

    new_status = not email_result.data.get("is_starred", False)

    update_result = (
        supabase.table("emails")
        .update({"is_starred": new_status})
        .eq("id", email_id)
        .execute()
    )

    return {
        "success": True,
        "is_starred": new_status,
    }


@router.post("/{email_id}/read")
async def mark_as_read(
    email_id: str,
    is_read: bool = True,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Mark email as read or unread."""
    supabase = get_supabase_admin_client()

    result = (
        supabase.table("emails")
        .update({"is_read": is_read})
        .eq("id", email_id)
        .eq("user_id", current_user.id)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Email not found")

    return {"success": True, "is_read": is_read}


@router.post("/{email_id}/archive")
async def archive_email(
    email_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Archive an email."""
    supabase = get_supabase_admin_client()

    result = (
        supabase.table("emails")
        .update({"is_archived": True})
        .eq("id", email_id)
        .eq("user_id", current_user.id)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Email not found")

    return {"success": True, "archived": True}


@router.post("/retriage")
async def retriage_emails(
    email_ids: List[str],
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Re-run triage on specified emails."""
    if not email_ids:
        return {"success": True, "stats": {"processed": 0}}

    triage_service = TriageService(current_user.id)
    stats = await triage_service.batch_categorize_and_update(email_ids)

    return {"success": True, "stats": stats}


@router.get("/vip/list")
async def list_vip_senders(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get list of VIP senders."""
    supabase = get_supabase_admin_client()

    result = (
        supabase.table("user_profiles")
        .select("vip_senders")
        .eq("id", current_user.id)
        .single()
        .execute()
    )

    vip_senders = result.data.get("vip_senders", []) if result.data else []

    return {"success": True, "data": vip_senders}


@router.post("/vip/add")
async def add_vip_sender(
    request: VIPSenderRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Add a sender to VIP list."""
    triage_service = TriageService(current_user.id)
    await triage_service.add_vip_sender(request.email)

    return {"success": True, "message": f"Added {request.email} to VIP list"}


@router.post("/vip/remove")
async def remove_vip_sender(
    request: VIPSenderRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Remove a sender from VIP list."""
    triage_service = TriageService(current_user.id)
    await triage_service.remove_vip_sender(request.email)

    return {"success": True, "message": f"Removed {request.email} from VIP list"}


@router.get("/feedback/patterns")
async def get_feedback_patterns(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get feedback patterns and suggested VIPs."""
    feedback_service = FeedbackService(current_user.id)
    patterns = await feedback_service.get_correction_patterns()

    return {"success": True, "data": patterns}


@router.get("/feedback/accuracy")
async def get_accuracy_stats(
    days: int = Query(30, ge=7, le=90),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get categorization accuracy statistics."""
    feedback_service = FeedbackService(current_user.id)
    stats = await feedback_service.get_accuracy_stats(days=days)

    return {"success": True, "data": stats}


# ============= Email Drafting Endpoints =============


@router.post("/{email_id}/draft")
async def generate_draft(
    email_id: str,
    request: DraftRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Generate an AI draft reply for an email.

    Args:
        email_id: Email to reply to
        request: Drafting command (e.g., "reply yes", "decline politely")
    """
    drafting_service = DraftingService(current_user.id)

    try:
        draft = await drafting_service.generate_draft(
            email_id=email_id,
            command=request.command,
        )
        return {"success": True, "data": draft}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/{email_id}/quick-replies")
async def get_quick_replies(
    email_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get quick reply suggestions for an email."""
    drafting_service = DraftingService(current_user.id)
    replies = await drafting_service.get_quick_replies(email_id)

    return {"success": True, "data": replies}


@router.get("/drafts")
async def list_drafts(
    limit: int = Query(20, ge=1, le=50),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """List user's email drafts."""
    drafting_service = DraftingService(current_user.id)
    drafts = await drafting_service.list_drafts(limit=limit)

    return {"success": True, "data": drafts}


@router.get("/drafts/{draft_id}")
async def get_draft(
    draft_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get a specific draft."""
    drafting_service = DraftingService(current_user.id)
    draft = await drafting_service.get_draft(draft_id)

    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")

    return {"success": True, "data": draft}


@router.post("/drafts/{draft_id}/refine")
async def refine_draft(
    draft_id: str,
    request: DraftRefineRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Refine a draft based on user feedback."""
    drafting_service = DraftingService(current_user.id)

    try:
        refined = await drafting_service.refine_draft(
            draft_id=draft_id,
            feedback=request.feedback,
        )
        return {"success": True, "data": refined}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/drafts/{draft_id}/tone")
async def adjust_draft_tone(
    draft_id: str,
    request: DraftToneRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Adjust the tone of a draft."""
    drafting_service = DraftingService(current_user.id)

    try:
        adjusted = await drafting_service.adjust_draft_tone(
            draft_id=draft_id,
            tone=request.tone,
        )
        return {"success": True, "data": adjusted}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch("/drafts/{draft_id}")
async def save_draft(
    draft_id: str,
    request: DraftSaveRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Save/update a draft manually."""
    drafting_service = DraftingService(current_user.id)

    draft = await drafting_service.save_draft(
        draft_id=draft_id,
        subject=request.subject,
        body=request.body,
    )

    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")

    return {"success": True, "data": draft}


@router.delete("/drafts/{draft_id}")
async def delete_draft(
    draft_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Delete a draft."""
    drafting_service = DraftingService(current_user.id)
    deleted = await drafting_service.delete_draft(draft_id)

    if not deleted:
        raise HTTPException(status_code=404, detail="Draft not found")

    return {"success": True, "message": "Draft deleted"}


# ============= Email Sending Endpoints =============


class SendEmailRequest(BaseModel):
    """Request to send an email."""

    to: List[str]
    subject: str
    body: str
    cc: Optional[List[str]] = None
    reply_to_email_id: Optional[str] = None


class SendReplyRequest(BaseModel):
    """Request to send a reply."""

    body: str
    subject: Optional[str] = None
    cc: Optional[List[str]] = None


@router.post("/send")
async def send_email(
    request: SendEmailRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Send a new email or reply.

    Args:
        request: Email details (to, subject, body, cc, reply_to)
    """
    from src.services.gmail_service import EmailService

    email_service = EmailService(current_user.id)

    try:
        if request.reply_to_email_id:
            # This is a reply
            result = await email_service.send_reply(
                original_email_id=request.reply_to_email_id,
                body=request.body,
                subject=request.subject,
                cc=request.cc,
            )
        else:
            # New email
            result = await email_service.send_email(
                to=request.to,
                subject=request.subject,
                body=request.body,
                cc=request.cc,
            )

        if result:
            return {
                "success": True,
                "data": {
                    "gmail_id": result.get("id"),
                    "thread_id": result.get("threadId"),
                },
            }
        else:
            raise HTTPException(status_code=500, detail="Failed to send email")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{email_id}/send-reply")
async def send_reply(
    email_id: str,
    request: SendReplyRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Send a reply to a specific email.

    Args:
        email_id: Email to reply to
        request: Reply details (body, optional subject and cc)
    """
    from src.services.gmail_service import EmailService

    email_service = EmailService(current_user.id)

    try:
        result = await email_service.send_reply(
            original_email_id=email_id,
            body=request.body,
            subject=request.subject,
            cc=request.cc,
        )

        if result:
            return {
                "success": True,
                "data": {
                    "gmail_id": result.get("id"),
                    "thread_id": result.get("threadId"),
                },
            }
        else:
            raise HTTPException(status_code=500, detail="Failed to send reply")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============= Email Context Endpoints =============


@router.get("/{email_id}/context")
async def get_email_context(
    email_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get contextual information about an email's sender.

    Returns contact profile, interaction history, and related documents.
    """
    from src.services.contact_service import ContactService
    from src.services.interaction_service import InteractionService
    from src.services.drive_service import DriveFileService

    supabase = get_supabase_admin_client()

    # Get email to find sender
    email_result = (
        supabase.table("emails")
        .select("from_address, from_name, subject, body_text")
        .eq("id", email_id)
        .eq("user_id", current_user.id)
        .single()
        .execute()
    )

    if not email_result.data:
        raise HTTPException(status_code=404, detail="Email not found")

    sender_email = email_result.data["from_address"]
    sender_name = email_result.data.get("from_name")
    subject = email_result.data.get("subject", "")
    body = email_result.data.get("body_text", "")

    # Get contact profile
    contact_service = ContactService(current_user.id)
    contact_profile = await contact_service.get_contact_profile(sender_email)

    # Get interaction history
    interaction_service = InteractionService(current_user.id)
    interaction_history = await interaction_service.get_interaction_history(
        sender_email,
        email_limit=10,
        meeting_limit=5,
    )

    # Get related documents
    drive_service = DriveFileService(current_user.id)
    try:
        related_docs = await drive_service.suggest_attachments_for_email(
            subject, body[:500] if body else "", max_suggestions=5
        )
    except Exception:
        related_docs = []

    # Get upcoming meetings with this contact
    upcoming_meetings = await interaction_service.get_upcoming_meetings_with_contact(
        sender_email, limit=3
    )

    return {
        "success": True,
        "data": {
            "contact": {
                "email": contact_profile.email,
                "name": contact_profile.name or sender_name,
                "company": contact_profile.company,
                "role": contact_profile.role,
                "first_contact": contact_profile.first_contact.isoformat() if contact_profile.first_contact else None,
                "last_contact": contact_profile.last_contact.isoformat() if contact_profile.last_contact else None,
                "total_emails_sent": contact_profile.total_emails_sent,
                "total_emails_received": contact_profile.total_emails_received,
                "interaction_frequency": contact_profile.interaction_frequency,
                "is_vip": contact_profile.is_vip,
                "common_subjects": contact_profile.common_subjects,
            },
            "interaction_history": {
                "total_emails": interaction_history.total_emails,
                "total_meetings": interaction_history.total_meetings,
                "relationship_score": interaction_history.relationship_score,
                "recent_emails": [
                    {
                        "id": e.id,
                        "subject": e.subject,
                        "snippet": e.snippet,
                        "direction": e.direction,
                        "timestamp": e.timestamp.isoformat(),
                        "is_read": e.is_read,
                    }
                    for e in interaction_history.recent_emails
                ],
                "recent_meetings": [
                    {
                        "id": m.id,
                        "title": m.title,
                        "start_time": m.start_time.isoformat(),
                        "end_time": m.end_time.isoformat(),
                        "location": m.location,
                        "is_past": m.is_past,
                    }
                    for m in interaction_history.recent_meetings
                ],
            },
            "upcoming_meetings": [
                {
                    "id": m.id,
                    "title": m.title,
                    "start_time": m.start_time.isoformat(),
                    "end_time": m.end_time.isoformat(),
                    "location": m.location,
                }
                for m in upcoming_meetings
            ],
            "related_documents": [
                {
                    "id": doc.get("id"),
                    "name": doc.get("name"),
                    "mimeType": doc.get("mimeType"),
                    "webViewLink": doc.get("webViewLink"),
                    "matched_keyword": doc.get("matched_keyword"),
                }
                for doc in related_docs
            ],
        },
    }
