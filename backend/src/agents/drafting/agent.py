"""AI agent for email drafting using OpenRouter."""

import json
import re
from typing import Any, Dict, Optional

from src.core.openrouter import OpenRouterClient
from .prompts import (
    SYSTEM_PROMPT,
    DRAFT_GENERATION_PROMPT,
    REFINEMENT_PROMPT,
    TONE_ADJUSTMENT_PROMPTS,
)


class DraftingAgent:
    """Agent for generating and refining email drafts."""

    def __init__(self):
        """Initialize the drafting agent."""
        self.client = OpenRouterClient()

    def _parse_json_response(self, response: str) -> Dict[str, Any]:
        """Extract and parse JSON from response text."""
        # Try to find JSON in the response
        json_match = re.search(r'\{[\s\S]*\}', response)
        if json_match:
            try:
                return json.loads(json_match.group())
            except json.JSONDecodeError:
                pass

        # If JSON parsing fails, return a structured response
        return {
            "subject": "Re: Email",
            "body": response.strip(),
            "tone": "semiformal",
        }

    async def generate_draft(
        self,
        email_data: Dict[str, Any],
        command: str,
        user_name: str = "User",
    ) -> Dict[str, Any]:
        """Generate an email draft based on user command.

        Args:
            email_data: Original email information (from, subject, body, date)
            command: User's drafting command (e.g., "reply yes", "decline politely")
            user_name: User's name for sign-off

        Returns:
            Dict with subject, body, tone, and optional suggested_send_time
        """
        prompt = DRAFT_GENERATION_PROMPT.format(
            from_address=email_data.get("from_address", "Unknown"),
            from_name=email_data.get("from_name", ""),
            subject=email_data.get("subject", "(no subject)"),
            date=email_data.get("date", ""),
            body=email_data.get("body", ""),
            command=command,
            user_name=user_name,
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "subject": f"Re: {email_data.get('subject', '')}",
                "body": "I was unable to generate a draft. Please try again.",
                "tone": "semiformal",
                "error": True,
            }

        return self._parse_json_response(response)

    async def refine_draft(
        self,
        current_subject: str,
        current_body: str,
        feedback: str,
    ) -> Dict[str, Any]:
        """Refine an existing draft based on user feedback.

        Args:
            current_subject: Current draft subject
            current_body: Current draft body
            feedback: User's refinement request

        Returns:
            Dict with refined subject and body
        """
        prompt = REFINEMENT_PROMPT.format(
            subject=current_subject,
            body=current_body,
            feedback=feedback,
        )

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return {
                "subject": current_subject,
                "body": current_body,
                "error": True,
            }

        return self._parse_json_response(response)

    async def adjust_tone(
        self,
        current_body: str,
        tone: str,
    ) -> str:
        """Adjust the tone of an email draft.

        Args:
            current_body: Current draft body
            tone: Target tone (formal, casual, shorter, longer, urgent)

        Returns:
            Adjusted email body
        """
        if tone not in TONE_ADJUSTMENT_PROMPTS:
            return current_body

        prompt = f"""Current email:
---
{current_body}
---

{TONE_ADJUSTMENT_PROMPTS[tone]}

Return only the adjusted email body, no additional commentary."""

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        return response if response else current_body

    async def suggest_quick_replies(
        self,
        email_data: Dict[str, Any],
    ) -> list[Dict[str, str]]:
        """Generate quick reply suggestions for an email.

        Args:
            email_data: Original email information

        Returns:
            List of quick reply options with label and body preview
        """
        prompt = f"""Analyze this email and suggest 3 quick reply options.

From: {email_data.get("from_address", "Unknown")}
Subject: {email_data.get("subject", "(no subject)")}
---
{email_data.get("body", "")[:500]}
---

Return a JSON array with 3 quick replies:
[
  {{"label": "Short label (2-3 words)", "preview": "First 50 chars of reply...", "full_body": "Complete reply text"}},
  ...
]

Choose appropriate reply types like: Confirm, Decline, Ask for details, Acknowledge, Schedule meeting, etc.
Return ONLY the JSON array."""

        response = await self.client.chat(
            system=SYSTEM_PROMPT,
            user=prompt,
        )

        if not response:
            return []

        # Try to parse JSON array
        try:
            json_match = re.search(r'\[[\s\S]*\]', response)
            if json_match:
                return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

        return []
