"""Email drafting service."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import uuid4

from src.core.supabase import get_supabase_admin_client
from src.agents.drafting.agent import DraftingAgent


class DraftingService:
    """Service for AI-powered email drafting."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()
        self.agent = DraftingAgent()

    async def get_email_for_drafting(self, email_id: str) -> Optional[Dict[str, Any]]:
        """Get email data needed for drafting.

        Args:
            email_id: Email UUID

        Returns:
            Email data or None
        """
        result = (
            self.supabase.table("emails")
            .select("id, from_address, from_name, subject, body_text, received_at")
            .eq("id", email_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        if not result.data:
            return None

        return {
            "id": result.data["id"],
            "from_address": result.data["from_address"],
            "from_name": result.data.get("from_name", ""),
            "subject": result.data.get("subject", "(no subject)"),
            "body": result.data.get("body_text", ""),
            "date": result.data.get("received_at", ""),
        }

    async def get_user_name(self) -> str:
        """Get the user's display name for email signatures.

        Returns:
            User's display name or 'User'
        """
        result = (
            self.supabase.table("users")
            .select("display_name, email")
            .eq("id", self.user_id)
            .single()
            .execute()
        )

        if result.data:
            return result.data.get("display_name") or result.data.get("email", "").split("@")[0] or "User"
        return "User"

    async def generate_draft(
        self,
        email_id: str,
        command: str,
    ) -> Dict[str, Any]:
        """Generate an email draft for a reply.

        Args:
            email_id: Original email UUID
            command: User's drafting command

        Returns:
            Generated draft with subject, body, etc.
        """
        email_data = await self.get_email_for_drafting(email_id)
        if not email_data:
            raise ValueError("Email not found")

        user_name = await self.get_user_name()

        draft = await self.agent.generate_draft(
            email_data=email_data,
            command=command,
            user_name=user_name,
        )

        # Save draft to database
        draft_id = str(uuid4())
        draft_record = {
            "id": draft_id,
            "user_id": self.user_id,
            "reply_to_email_id": email_id,
            "subject": draft.get("subject", ""),
            "body": draft.get("body", ""),
            "tone": draft.get("tone", "semiformal"),
            "status": "draft",
            "created_at": datetime.utcnow().isoformat(),
        }

        self.supabase.table("email_drafts").insert(draft_record).execute()

        return {
            "id": draft_id,
            **draft,
        }

    async def refine_draft(
        self,
        draft_id: str,
        feedback: str,
    ) -> Dict[str, Any]:
        """Refine an existing draft.

        Args:
            draft_id: Draft UUID
            feedback: User's refinement request

        Returns:
            Refined draft
        """
        # Get current draft
        result = (
            self.supabase.table("email_drafts")
            .select("*")
            .eq("id", draft_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        if not result.data:
            raise ValueError("Draft not found")

        current = result.data

        # Refine with AI
        refined = await self.agent.refine_draft(
            current_subject=current["subject"],
            current_body=current["body"],
            feedback=feedback,
        )

        # Update draft
        self.supabase.table("email_drafts").update({
            "subject": refined.get("subject", current["subject"]),
            "body": refined.get("body", current["body"]),
            "updated_at": datetime.utcnow().isoformat(),
        }).eq("id", draft_id).execute()

        return {
            "id": draft_id,
            **refined,
        }

    async def adjust_draft_tone(
        self,
        draft_id: str,
        tone: str,
    ) -> Dict[str, Any]:
        """Adjust the tone of a draft.

        Args:
            draft_id: Draft UUID
            tone: Target tone (formal, casual, shorter, longer, urgent)

        Returns:
            Adjusted draft
        """
        # Get current draft
        result = (
            self.supabase.table("email_drafts")
            .select("*")
            .eq("id", draft_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        if not result.data:
            raise ValueError("Draft not found")

        current = result.data

        # Adjust tone with AI
        adjusted_body = await self.agent.adjust_tone(
            current_body=current["body"],
            tone=tone,
        )

        # Update draft
        self.supabase.table("email_drafts").update({
            "body": adjusted_body,
            "tone": tone if tone in ["formal", "casual"] else current.get("tone", "semiformal"),
            "updated_at": datetime.utcnow().isoformat(),
        }).eq("id", draft_id).execute()

        return {
            "id": draft_id,
            "subject": current["subject"],
            "body": adjusted_body,
            "tone": tone,
        }

    async def get_quick_replies(
        self,
        email_id: str,
    ) -> List[Dict[str, str]]:
        """Get quick reply suggestions for an email.

        Args:
            email_id: Email UUID

        Returns:
            List of quick reply options
        """
        email_data = await self.get_email_for_drafting(email_id)
        if not email_data:
            return []

        return await self.agent.suggest_quick_replies(email_data)

    async def save_draft(
        self,
        draft_id: str,
        subject: str,
        body: str,
    ) -> Dict[str, Any]:
        """Manually save/update a draft.

        Args:
            draft_id: Draft UUID
            subject: Email subject
            body: Email body

        Returns:
            Updated draft
        """
        result = (
            self.supabase.table("email_drafts")
            .update({
                "subject": subject,
                "body": body,
                "updated_at": datetime.utcnow().isoformat(),
            })
            .eq("id", draft_id)
            .eq("user_id", self.user_id)
            .execute()
        )

        return result.data[0] if result.data else {}

    async def delete_draft(self, draft_id: str) -> bool:
        """Delete a draft.

        Args:
            draft_id: Draft UUID

        Returns:
            True if deleted
        """
        result = (
            self.supabase.table("email_drafts")
            .delete()
            .eq("id", draft_id)
            .eq("user_id", self.user_id)
            .execute()
        )

        return bool(result.data)

    async def get_draft(self, draft_id: str) -> Optional[Dict[str, Any]]:
        """Get a specific draft.

        Args:
            draft_id: Draft UUID

        Returns:
            Draft data or None
        """
        result = (
            self.supabase.table("email_drafts")
            .select("*")
            .eq("id", draft_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        return result.data if result.data else None

    async def list_drafts(
        self,
        limit: int = 20,
    ) -> List[Dict[str, Any]]:
        """List user's drafts.

        Args:
            limit: Maximum number of drafts

        Returns:
            List of draft records
        """
        result = (
            self.supabase.table("email_drafts")
            .select("*, emails(subject, from_address)")
            .eq("user_id", self.user_id)
            .eq("status", "draft")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )

        return result.data or []
