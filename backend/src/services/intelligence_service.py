"""Service for intelligence insights and news aggregation."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from src.core.supabase import get_supabase_client
from src.agents.intelligence.agent import DossierAgent


class IntelligenceService:
    """Service for generating intelligence insights and news feeds."""

    def __init__(self):
        """Initialize the intelligence service."""
        self.supabase = get_supabase_client()
        self.agent = DossierAgent()

    async def get_intelligence_feed(
        self,
        user_id: str,
        limit: int = 20,
    ) -> Dict[str, Any]:
        """Get personalized intelligence feed for a user.

        Args:
            user_id: User ID
            limit: Maximum number of items to return

        Returns:
            Intelligence feed with insights and recommendations
        """
        # Gather data for analysis
        email_patterns = await self._analyze_email_patterns(user_id)
        calendar_trends = await self._analyze_calendar_trends(user_id)
        task_status = await self._get_task_status(user_id)
        recent_mentions = await self._get_recent_mentions(user_id)

        # Generate insights
        insights = await self.agent.generate_insights(
            email_patterns=email_patterns,
            calendar_trends=calendar_trends,
            task_status=task_status,
            recent_mentions=recent_mentions,
        )

        # Get news digest
        user_interests = await self._get_user_interests(user_id)
        recent_topics = await self._extract_recent_topics(user_id)

        news_digest = await self.agent.generate_news_digest(
            user_interests=user_interests,
            recent_topics=recent_topics,
            industry_context="",
        )

        # Combine into feed
        feed_items = []

        # Add insights
        for insight in insights.get("insights", [])[:10]:
            feed_items.append({
                "type": "insight",
                "priority": insight.get("priority", "medium"),
                "title": insight.get("title", ""),
                "description": insight.get("description", ""),
                "action_items": insight.get("action_items", []),
                "timestamp": datetime.utcnow().isoformat(),
            })

        # Add news items
        for news in news_digest.get("digest_items", [])[:5]:
            feed_items.append({
                "type": "news",
                "priority": "low",
                "title": news.get("title", ""),
                "description": news.get("summary", ""),
                "relevance": news.get("relevance", ""),
                "category": news.get("category", ""),
                "timestamp": datetime.utcnow().isoformat(),
            })

        # Sort by priority
        priority_order = {"high": 0, "medium": 1, "low": 2}
        feed_items.sort(key=lambda x: priority_order.get(x.get("priority", "low"), 2))

        return {
            "items": feed_items[:limit],
            "summary": insights.get("summary", ""),
            "attention_needed": insights.get("attention_needed", []),
            "trending_topics": news_digest.get("trending_topics", []),
            "generated_at": datetime.utcnow().isoformat(),
        }

    async def detect_competitor_mentions(
        self,
        user_id: str,
        email_id: Optional[str] = None,
        known_competitors: List[str] = None,
    ) -> Dict[str, Any]:
        """Detect competitor mentions in emails.

        Args:
            user_id: User ID
            email_id: Specific email ID to analyze (optional)
            known_competitors: List of known competitor names

        Returns:
            Competitor mentions and market intelligence
        """
        # Get email content
        if email_id:
            try:
                response = (
                    self.supabase.table("emails")
                    .select("body_text, subject")
                    .eq("user_id", user_id)
                    .eq("id", email_id)
                    .single()
                    .execute()
                )
                email_content = (response.data or {}).get("body_text", "")
                email_content = (response.data or {}).get("subject", "") + "\n" + email_content
            except Exception:
                email_content = ""
        else:
            # Analyze recent emails
            try:
                response = (
                    self.supabase.table("emails")
                    .select("body_text, subject")
                    .eq("user_id", user_id)
                    .order("received_at", desc=True)
                    .limit(10)
                    .execute()
                )
                email_content = "\n\n".join([
                    f"Subject: {e.get('subject', '')}\n{e.get('body_text', '')}"
                    for e in response.data or []
                ])
            except Exception:
                email_content = ""

        if not email_content:
            return {
                "competitor_mentions": [],
                "market_intelligence": [],
                "suggested_actions": [],
            }

        return await self.agent.detect_competitor_mentions(
            email_content=email_content,
            known_competitors=known_competitors or [],
        )

    async def get_quick_brief(
        self,
        user_id: str,
    ) -> Dict[str, Any]:
        """Get a quick 30-second briefing.

        Args:
            user_id: User ID

        Returns:
            Quick briefing content
        """
        # Get upcoming meetings
        now = datetime.utcnow()
        end_time = now + timedelta(hours=4)

        try:
            meetings_response = (
                self.supabase.table("meetings")
                .select("id, title, start_time, location")
                .eq("user_id", user_id)
                .gte("start_time", now.isoformat())
                .lte("start_time", end_time.isoformat())
                .order("start_time")
                .limit(5)
                .execute()
            )
            upcoming_meetings = meetings_response.data or []
        except Exception:
            upcoming_meetings = []

        # Get urgent emails (FOCUS category, unread)
        try:
            emails_response = (
                self.supabase.table("emails")
                .select("id, from_name, from_address, subject")
                .eq("user_id", user_id)
                .eq("category", "FOCUS")
                .eq("is_read", False)
                .order("received_at", desc=True)
                .limit(5)
                .execute()
            )
            urgent_emails = emails_response.data or []
        except Exception:
            urgent_emails = []

        # Get pending tasks
        try:
            tasks_response = (
                self.supabase.table("tasks")
                .select("id, title, due_date, priority")
                .eq("user_id", user_id)
                .in_("status", ["todo", "in_progress"])
                .order("priority", desc=True)
                .order("due_date")
                .limit(5)
                .execute()
            )
            pending_tasks = tasks_response.data or []
        except Exception:
            pending_tasks = []

        return await self.agent.generate_quick_brief(
            upcoming_meetings=upcoming_meetings,
            urgent_emails=urgent_emails,
            pending_tasks=pending_tasks,
        )

    async def _analyze_email_patterns(
        self,
        user_id: str,
    ) -> Dict[str, Any]:
        """Analyze email patterns for insights."""
        now = datetime.utcnow()
        week_ago = now - timedelta(days=7)

        try:
            response = (
                self.supabase.table("emails")
                .select("category, is_read, from_address, received_at")
                .eq("user_id", user_id)
                .gte("received_at", week_ago.isoformat())
                .execute()
            )
            emails = response.data or []
        except Exception:
            emails = []

        # Analyze patterns
        total = len(emails)
        unread = sum(1 for e in emails if not e.get("is_read"))
        by_category = {}
        top_senders = {}

        for email in emails:
            cat = email.get("category", "unknown")
            by_category[cat] = by_category.get(cat, 0) + 1

            sender = email.get("from_address", "")
            top_senders[sender] = top_senders.get(sender, 0) + 1

        # Get top 5 senders
        sorted_senders = sorted(top_senders.items(), key=lambda x: x[1], reverse=True)[:5]

        return {
            "total_emails_week": total,
            "unread_count": unread,
            "by_category": by_category,
            "top_senders": [{"email": s[0], "count": s[1]} for s in sorted_senders],
            "avg_per_day": total / 7 if total > 0 else 0,
        }

    async def _analyze_calendar_trends(
        self,
        user_id: str,
    ) -> Dict[str, Any]:
        """Analyze calendar trends for insights."""
        now = datetime.utcnow()
        week_ago = now - timedelta(days=7)
        week_ahead = now + timedelta(days=7)

        try:
            # Past week
            past_response = (
                self.supabase.table("meetings")
                .select("id, start_time, end_time")
                .eq("user_id", user_id)
                .gte("start_time", week_ago.isoformat())
                .lte("start_time", now.isoformat())
                .execute()
            )
            past_meetings = past_response.data or []

            # Upcoming week
            future_response = (
                self.supabase.table("meetings")
                .select("id, start_time, end_time")
                .eq("user_id", user_id)
                .gte("start_time", now.isoformat())
                .lte("start_time", week_ahead.isoformat())
                .execute()
            )
            future_meetings = future_response.data or []
        except Exception:
            past_meetings = []
            future_meetings = []

        return {
            "meetings_last_week": len(past_meetings),
            "meetings_next_week": len(future_meetings),
            "busiest_day": "Monday",  # Would calculate from data
            "avg_meetings_per_day": len(past_meetings) / 7 if past_meetings else 0,
        }

    async def _get_task_status(
        self,
        user_id: str,
    ) -> Dict[str, Any]:
        """Get current task status summary."""
        try:
            response = (
                self.supabase.table("tasks")
                .select("status, priority, due_date")
                .eq("user_id", user_id)
                .execute()
            )
            tasks = response.data or []
        except Exception:
            tasks = []

        by_status = {}
        overdue = 0
        now = datetime.utcnow()

        for task in tasks:
            status = task.get("status", "unknown")
            by_status[status] = by_status.get(status, 0) + 1

            due_date = task.get("due_date")
            if due_date and status not in ["done", "completed"]:
                try:
                    due = datetime.fromisoformat(due_date.replace("Z", "+00:00"))
                    if due < now:
                        overdue += 1
                except Exception:
                    pass

        return {
            "total_tasks": len(tasks),
            "by_status": by_status,
            "overdue_count": overdue,
        }

    async def _get_recent_mentions(
        self,
        user_id: str,
    ) -> List[str]:
        """Get recent keyword mentions from emails."""
        # This would extract key terms from recent emails
        # For now, return sample mentions
        return [
            "Q1 planning",
            "budget review",
            "product launch",
        ]

    async def _get_user_interests(
        self,
        user_id: str,
    ) -> List[str]:
        """Get user interests for personalization."""
        # This would come from user settings or be inferred
        # For now, return general business interests
        return [
            "technology",
            "business strategy",
            "market trends",
            "leadership",
        ]

    async def _extract_recent_topics(
        self,
        user_id: str,
    ) -> List[str]:
        """Extract topics from recent communications."""
        # This would use NLP to extract topics
        # For now, return sample topics
        return [
            "project updates",
            "team coordination",
            "client meetings",
        ]
