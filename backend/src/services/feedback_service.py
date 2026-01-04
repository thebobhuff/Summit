"""Feedback learning service for email categorization improvements."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from src.core.supabase import get_supabase_admin_client


class FeedbackService:
    """Service for recording and learning from user feedback on email categorization."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()

    async def record_category_correction(
        self,
        email_id: str,
        original_category: str,
        corrected_category: str,
    ) -> Dict[str, Any]:
        """Record a user's category correction for learning.

        Args:
            email_id: Email UUID that was corrected
            original_category: The AI-assigned category
            corrected_category: The user's corrected category

        Returns:
            Created feedback record
        """
        # Don't record if no change
        if original_category == corrected_category:
            return {}

        feedback_data = {
            "user_id": self.user_id,
            "email_id": email_id,
            "original_category": original_category,
            "corrected_category": corrected_category,
        }

        result = self.supabase.table("email_feedback").insert(feedback_data).execute()

        return result.data[0] if result.data else {}

    async def get_recent_corrections(
        self,
        limit: int = 20,
        days: int = 30,
    ) -> List[Dict[str, Any]]:
        """Get recent corrections for learning context.

        Args:
            limit: Maximum corrections to return
            days: Only include corrections from last N days

        Returns:
            List of recent corrections with email details
        """
        since_date = datetime.utcnow() - timedelta(days=days)

        result = (
            self.supabase.table("email_feedback")
            .select(
                "id, original_category, corrected_category, created_at, "
                "emails(from_address, from_name, subject)"
            )
            .eq("user_id", self.user_id)
            .gte("created_at", since_date.isoformat())
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )

        return result.data or []

    async def get_correction_patterns(self) -> Dict[str, Any]:
        """Analyze correction patterns for the user.

        Returns:
            Pattern analysis including common corrections and suggested VIPs
        """
        # Get all corrections from last 90 days
        corrections = await self.get_recent_corrections(limit=100, days=90)

        if not corrections:
            return {
                "total_corrections": 0,
                "patterns": [],
                "suggested_vips": [],
            }

        # Analyze patterns
        pattern_counts = {}
        sender_upgrades = {}  # Senders often upgraded to FOCUS

        for correction in corrections:
            # Count correction patterns
            pattern = f"{correction['original_category']} → {correction['corrected_category']}"
            pattern_counts[pattern] = pattern_counts.get(pattern, 0) + 1

            # Track senders upgraded to FOCUS
            if correction["corrected_category"] == "FOCUS":
                email_data = correction.get("emails", {})
                if email_data:
                    sender = email_data.get("from_address")
                    if sender:
                        sender_upgrades[sender] = sender_upgrades.get(sender, 0) + 1

        # Find suggested VIPs (senders upgraded to FOCUS 2+ times)
        suggested_vips = [
            {"email": sender, "upgrade_count": count}
            for sender, count in sender_upgrades.items()
            if count >= 2
        ]
        suggested_vips.sort(key=lambda x: x["upgrade_count"], reverse=True)

        # Format patterns
        patterns = [
            {"pattern": pattern, "count": count}
            for pattern, count in pattern_counts.items()
        ]
        patterns.sort(key=lambda x: x["count"], reverse=True)

        return {
            "total_corrections": len(corrections),
            "patterns": patterns[:10],
            "suggested_vips": suggested_vips[:5],
        }

    async def get_accuracy_stats(self, days: int = 30) -> Dict[str, Any]:
        """Calculate categorization accuracy statistics.

        Args:
            days: Time period to analyze

        Returns:
            Accuracy statistics
        """
        since_date = datetime.utcnow() - timedelta(days=days)

        # Get total emails categorized in period
        total_emails = (
            self.supabase.table("emails")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .gte("created_at", since_date.isoformat())
            .not_.is_("category", "null")
            .execute()
        )

        # Get corrections in period
        corrections = (
            self.supabase.table("email_feedback")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .gte("created_at", since_date.isoformat())
            .execute()
        )

        total = total_emails.count or 0
        corrected = corrections.count or 0

        if total == 0:
            accuracy = 1.0
        else:
            accuracy = (total - corrected) / total

        return {
            "period_days": days,
            "total_categorized": total,
            "corrections_made": corrected,
            "accuracy_rate": round(accuracy, 4),
            "accuracy_percentage": round(accuracy * 100, 1),
        }

    async def apply_learned_rules(self, email: Dict[str, Any]) -> Optional[str]:
        """Apply learned rules from corrections to an email.

        This checks if we've seen enough corrections for this sender
        to automatically apply a category without AI.

        Args:
            email: Email data

        Returns:
            Category to apply, or None if no rule applies
        """
        from_address = email.get("from_address")
        if not from_address:
            return None

        # Check if sender has been corrected consistently
        result = (
            self.supabase.table("email_feedback")
            .select("corrected_category, emails!inner(from_address)")
            .eq("user_id", self.user_id)
            .eq("emails.from_address", from_address)
            .order("created_at", desc=True)
            .limit(5)
            .execute()
        )

        corrections = result.data or []

        if len(corrections) < 2:
            return None

        # Check if all corrections point to same category
        categories = [c["corrected_category"] for c in corrections]
        if len(set(categories)) == 1:
            # Consistent corrections - apply learned rule
            return categories[0]

        return None

    async def cleanup_old_feedback(self, days: int = 180) -> int:
        """Clean up feedback older than specified days.

        Args:
            days: Delete feedback older than this

        Returns:
            Number of records deleted
        """
        cutoff_date = datetime.utcnow() - timedelta(days=days)

        result = (
            self.supabase.table("email_feedback")
            .delete()
            .eq("user_id", self.user_id)
            .lt("created_at", cutoff_date.isoformat())
            .execute()
        )

        return len(result.data) if result.data else 0
