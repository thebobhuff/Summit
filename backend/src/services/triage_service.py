"""Email triage and categorization service."""

from typing import Any, Dict, List, Optional

from src.agents.triage.agent import TriageAgent
from src.core.supabase import get_supabase_admin_client


class TriageService:
    """Service for email triage and categorization."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()
        self.agent = TriageAgent()

    async def get_user_context(self) -> tuple[Dict[str, Any], List[str], List[Dict[str, Any]]]:
        """Get user profile, VIP senders, and recent corrections.

        Returns:
            Tuple of (user_profile, vip_senders, recent_corrections)
        """
        # Get user profile
        profile_result = (
            self.supabase.table("user_profiles")
            .select("*")
            .eq("id", self.user_id)
            .single()
            .execute()
        )
        user_profile = profile_result.data or {}

        # Get VIP senders from profile
        vip_senders = user_profile.get("vip_senders", [])

        # Get recent corrections for learning
        corrections_result = (
            self.supabase.table("email_feedback")
            .select("original_category, corrected_category, created_at, emails(from_address)")
            .eq("user_id", self.user_id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )

        recent_corrections = []
        for correction in corrections_result.data or []:
            from_address = None
            if correction.get("emails"):
                from_address = correction["emails"].get("from_address")
            recent_corrections.append({
                "original_category": correction["original_category"],
                "corrected_category": correction["corrected_category"],
                "from_address": from_address,
            })

        return user_profile, vip_senders, recent_corrections

    async def categorize_email(self, email: Dict[str, Any]) -> Dict[str, Any]:
        """Categorize a single email.

        Args:
            email: Email data dictionary

        Returns:
            Categorization result with category, confidence, reasoning
        """
        user_profile, vip_senders, recent_corrections = await self.get_user_context()

        # Check VIP first
        if self.is_vip_sender(email.get("from_address", ""), vip_senders):
            return {
                "category": "FOCUS",
                "confidence": 1.0,
                "reasoning": "Sender is on VIP list",
            }

        # Use AI agent for categorization
        result = await self.agent.categorize_email(
            email=email,
            user_profile=user_profile,
            vip_senders=vip_senders,
            recent_corrections=recent_corrections,
        )

        return dict(result)

    async def categorize_emails(self, emails: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Categorize a batch of emails.

        Args:
            emails: List of email data dictionaries

        Returns:
            List of categorization results
        """
        if not emails:
            return []

        user_profile, vip_senders, recent_corrections = await self.get_user_context()

        # Use batch categorization
        results = await self.agent.categorize_batch(
            emails=emails,
            user_profile=user_profile,
            vip_senders=vip_senders,
            recent_corrections=recent_corrections,
        )

        return results

    async def categorize_and_update(self, email_id: str) -> Optional[Dict[str, Any]]:
        """Categorize an email and update the database.

        Args:
            email_id: Email UUID

        Returns:
            Updated email record or None
        """
        # Get email
        email_result = (
            self.supabase.table("emails")
            .select("*")
            .eq("id", email_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        if not email_result.data:
            return None

        email = email_result.data

        # Categorize
        result = await self.categorize_email(email)

        # Update email
        update_result = (
            self.supabase.table("emails")
            .update({
                "category": result["category"],
                "category_confidence": result["confidence"],
                "category_reasoning": result["reasoning"],
            })
            .eq("id", email_id)
            .execute()
        )

        return update_result.data[0] if update_result.data else None

    async def batch_categorize_and_update(
        self,
        email_ids: List[str],
    ) -> Dict[str, int]:
        """Categorize multiple emails and update database.

        Args:
            email_ids: List of email UUIDs

        Returns:
            Stats about categorization
        """
        if not email_ids:
            return {"processed": 0, "focus": 0, "review": 0, "junk": 0}

        # Get emails
        emails_result = (
            self.supabase.table("emails")
            .select("*")
            .eq("user_id", self.user_id)
            .in_("id", email_ids)
            .execute()
        )

        emails = emails_result.data or []
        if not emails:
            return {"processed": 0, "focus": 0, "review": 0, "junk": 0}

        # Categorize batch
        results = await self.categorize_emails(emails)

        # Create lookup
        results_by_gmail_id = {r["gmail_id"]: r for r in results}

        # Update each email
        stats = {"processed": 0, "focus": 0, "review": 0, "junk": 0}

        for email in emails:
            gmail_id = email.get("gmail_id")
            if gmail_id in results_by_gmail_id:
                result = results_by_gmail_id[gmail_id]

                self.supabase.table("emails").update({
                    "category": result["category"],
                    "category_confidence": result["confidence"],
                    "category_reasoning": result["reasoning"],
                }).eq("id", email["id"]).execute()

                stats["processed"] += 1
                stats[result["category"].lower()] += 1

        return stats

    def is_vip_sender(self, from_address: str, vip_senders: List[str]) -> bool:
        """Check if sender is a VIP.

        Args:
            from_address: Sender's email address
            vip_senders: List of VIP email addresses

        Returns:
            True if sender is VIP
        """
        if not from_address or not vip_senders:
            return False

        from_lower = from_address.lower()
        return any(vip.lower() == from_lower for vip in vip_senders)

    async def add_vip_sender(self, email_address: str) -> bool:
        """Add a sender to VIP list.

        Args:
            email_address: Email address to add

        Returns:
            True if added successfully
        """
        # Get current VIP list
        profile_result = (
            self.supabase.table("user_profiles")
            .select("vip_senders")
            .eq("id", self.user_id)
            .single()
            .execute()
        )

        current_vips = profile_result.data.get("vip_senders", []) if profile_result.data else []

        # Add if not already present
        if email_address.lower() not in [v.lower() for v in current_vips]:
            current_vips.append(email_address)

            self.supabase.table("user_profiles").update({
                "vip_senders": current_vips
            }).eq("id", self.user_id).execute()

        return True

    async def remove_vip_sender(self, email_address: str) -> bool:
        """Remove a sender from VIP list.

        Args:
            email_address: Email address to remove

        Returns:
            True if removed successfully
        """
        profile_result = (
            self.supabase.table("user_profiles")
            .select("vip_senders")
            .eq("id", self.user_id)
            .single()
            .execute()
        )

        current_vips = profile_result.data.get("vip_senders", []) if profile_result.data else []

        # Remove (case-insensitive)
        updated_vips = [v for v in current_vips if v.lower() != email_address.lower()]

        if len(updated_vips) != len(current_vips):
            self.supabase.table("user_profiles").update({
                "vip_senders": updated_vips
            }).eq("id", self.user_id).execute()

        return True
