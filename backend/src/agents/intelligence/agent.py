"""AI agent for generating meeting dossiers and intelligence insights."""

import json
import re
from datetime import datetime
from typing import Any, Dict, List, Optional

from src.core.openrouter import OpenRouterClient
from .prompts import (
    SYSTEM_PROMPT,
    DOSSIER_GENERATION_PROMPT,
    INSIGHT_GENERATION_PROMPT,
    COMPETITOR_DETECTION_PROMPT,
    NEWS_AGGREGATION_PROMPT,
    QUICK_BRIEF_PROMPT,
)


class DossierAgent:
    """Agent for generating meeting dossiers and executive intelligence."""

    def __init__(self):
        """Initialize the dossier agent."""
        self.client = OpenRouterClient()

    def _parse_json_response(self, response: str, default: Any = None) -> Any:
        """Extract and parse JSON from response text."""
        if default is None:
            default = {}

        # Try to find JSON in the response
        json_match = re.search(r'\{[\s\S]*\}', response)
        if json_match:
            try:
                return json.loads(json_match.group())
            except json.JSONDecodeError:
                pass

        return default

    def _format_attendees_info(self, attendees: List[Dict[str, Any]]) -> str:
        """Format attendee information for the prompt."""
        if not attendees:
            return "No attendees information available"

        lines = []
        for attendee in attendees:
            name = attendee.get("name", attendee.get("email", "Unknown"))
            email = attendee.get("email", "")
            role = attendee.get("role", "")
            company = attendee.get("company", "")

            info = f"- {name}"
            if email:
                info += f" ({email})"
            if role or company:
                info += f" - {role}{' at ' + company if company else ''}"
            lines.append(info)

        return "\n".join(lines)

    def _format_communication_history(self, history: List[Dict[str, Any]]) -> str:
        """Format communication history for the prompt."""
        if not history:
            return "No recent communication history available"

        lines = []
        for item in history[:10]:  # Limit to 10 most recent
            date = item.get("date", "")
            subject = item.get("subject", "(no subject)")
            direction = item.get("direction", "")
            snippet = item.get("snippet", "")[:100]

            lines.append(f"- [{date}] {direction}: {subject}")
            if snippet:
                lines.append(f"  Preview: {snippet}...")

        return "\n".join(lines)

    async def generate_dossier(
        self,
        meeting_data: Dict[str, Any],
        attendees_data: List[Dict[str, Any]],
        communication_history: List[Dict[str, Any]],
        related_documents: List[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Generate a comprehensive meeting dossier.

        Args:
            meeting_data: Meeting details (title, start_time, location, etc.)
            attendees_data: Information about meeting attendees
            communication_history: Recent email exchanges with attendees
            related_documents: Related documents from Drive

        Returns:
            Dict with dossier content
        """
        related_docs = related_documents or []
        docs_text = "\n".join([
            f"- {doc.get('name', 'Unknown')}: {doc.get('type', 'document')}"
            for doc in related_docs[:5]
        ]) if related_docs else "No related documents found"

        prompt = DOSSIER_GENERATION_PROMPT.format(
            meeting_title=meeting_data.get("title", "Meeting"),
            start_time=meeting_data.get("start_time", ""),
            location=meeting_data.get("location", "TBD"),
            attendees_info=self._format_attendees_info(attendees_data),
            communication_history=self._format_communication_history(communication_history),
            related_documents=docs_text,
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "summary": "Unable to generate dossier at this time.",
                "key_talking_points": [],
                "attendee_profiles": [],
                "discussion_topics": [],
                "potential_risks": [],
                "opportunities": [],
                "preparation_checklist": [],
                "error": True,
            }

        return self._parse_json_response(response, {
            "summary": "Dossier generated but parsing failed.",
            "key_talking_points": [],
            "attendee_profiles": [],
            "error": True,
        })

    async def generate_insights(
        self,
        email_patterns: Dict[str, Any],
        calendar_trends: Dict[str, Any],
        task_status: Dict[str, Any],
        recent_mentions: List[str] = None,
    ) -> Dict[str, Any]:
        """Generate executive insights from aggregated data.

        Args:
            email_patterns: Analysis of email patterns
            calendar_trends: Calendar usage trends
            task_status: Current task status summary
            recent_mentions: Recent keyword mentions

        Returns:
            Dict with insights and recommendations
        """
        prompt = INSIGHT_GENERATION_PROMPT.format(
            email_patterns=json.dumps(email_patterns, indent=2),
            calendar_trends=json.dumps(calendar_trends, indent=2),
            task_status=json.dumps(task_status, indent=2),
            recent_mentions="\n".join(recent_mentions or ["No specific mentions"]),
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "insights": [],
                "summary": "Unable to generate insights at this time.",
                "attention_needed": [],
                "error": True,
            }

        return self._parse_json_response(response, {
            "insights": [],
            "summary": "Insight generation failed.",
            "error": True,
        })

    async def detect_competitor_mentions(
        self,
        email_content: str,
        known_competitors: List[str] = None,
    ) -> Dict[str, Any]:
        """Detect competitor mentions in email content.

        Args:
            email_content: Email text to analyze
            known_competitors: List of known competitor names

        Returns:
            Dict with competitor mentions and market intelligence
        """
        competitors = known_competitors or []

        prompt = COMPETITOR_DETECTION_PROMPT.format(
            email_content=email_content[:2000],  # Limit content length
            known_competitors=", ".join(competitors) if competitors else "None specified",
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "competitor_mentions": [],
                "market_intelligence": [],
                "suggested_actions": [],
            }

        return self._parse_json_response(response, {
            "competitor_mentions": [],
            "market_intelligence": [],
            "suggested_actions": [],
        })

    async def generate_news_digest(
        self,
        user_interests: List[str],
        recent_topics: List[str],
        industry_context: str = "",
    ) -> Dict[str, Any]:
        """Generate a personalized news digest.

        Args:
            user_interests: User's areas of interest
            recent_topics: Topics from recent communications
            industry_context: Industry information

        Returns:
            Dict with digest items and trending topics
        """
        prompt = NEWS_AGGREGATION_PROMPT.format(
            user_interests=", ".join(user_interests) if user_interests else "General business",
            recent_topics=", ".join(recent_topics) if recent_topics else "No specific topics",
            industry_context=industry_context or "General industry",
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "digest_items": [],
                "trending_topics": [],
                "suggested_reading": [],
            }

        return self._parse_json_response(response, {
            "digest_items": [],
            "trending_topics": [],
            "suggested_reading": [],
        })

    async def generate_quick_brief(
        self,
        upcoming_meetings: List[Dict[str, Any]],
        urgent_emails: List[Dict[str, Any]],
        pending_tasks: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Generate a quick 30-second briefing.

        Args:
            upcoming_meetings: Next few meetings
            urgent_emails: Emails needing attention
            pending_tasks: Important pending tasks

        Returns:
            Dict with quick briefing content
        """
        meetings_text = "\n".join([
            f"- {m.get('title', 'Meeting')} at {m.get('start_time', 'TBD')}"
            for m in upcoming_meetings[:3]
        ]) if upcoming_meetings else "No upcoming meetings"

        emails_text = "\n".join([
            f"- From: {e.get('from_name', e.get('from_address', 'Unknown'))}: {e.get('subject', '(no subject)')}"
            for e in urgent_emails[:5]
        ]) if urgent_emails else "No urgent emails"

        tasks_text = "\n".join([
            f"- {t.get('title', 'Task')} (Due: {t.get('due_date', 'No due date')})"
            for t in pending_tasks[:5]
        ]) if pending_tasks else "No pending tasks"

        prompt = QUICK_BRIEF_PROMPT.format(
            current_time=datetime.now().strftime("%Y-%m-%d %H:%M"),
            upcoming_meetings=meetings_text,
            urgent_emails=emails_text,
            pending_tasks=tasks_text,
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "headline": "Unable to generate briefing",
                "immediate_priorities": [],
                "key_meetings": [],
                "urgent_items": [],
                "suggested_focus": "Review your calendar and inbox",
            }

        return self._parse_json_response(response, {
            "headline": "Briefing generation failed",
            "immediate_priorities": [],
            "key_meetings": [],
            "urgent_items": [],
            "suggested_focus": "Check your calendar",
        })
