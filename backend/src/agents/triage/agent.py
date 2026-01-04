"""Triage Agent implementation using LangGraph for email categorization."""

import json
from typing import Any, Dict, List, Literal, Optional, TypedDict

from src.agents.triage.prompts import (
    BATCH_CATEGORIZE_PROMPT,
    CATEGORIZE_PROMPT,
    SYSTEM_PROMPT,
    format_recent_corrections,
    format_user_context,
    format_vip_senders,
)
from src.core.openrouter import get_openrouter_client


class CategorizationResult(TypedDict):
    """Result of email categorization."""

    category: Literal["FOCUS", "REVIEW", "JUNK"]
    confidence: float
    reasoning: str


class TriageAgent:
    """Agent for intelligent email triage and categorization."""

    def __init__(self, model: Optional[str] = None):
        """Initialize the triage agent.

        Args:
            model: Optional model override for OpenRouter
        """
        self.client = get_openrouter_client(model)

    async def categorize_email(
        self,
        email: Dict[str, Any],
        user_profile: Optional[Dict[str, Any]] = None,
        vip_senders: Optional[List[str]] = None,
        recent_corrections: Optional[List[Dict[str, Any]]] = None,
    ) -> CategorizationResult:
        """Categorize a single email.

        Args:
            email: Email data with from_address, subject, body_text, etc.
            user_profile: User's profile for context
            vip_senders: List of VIP sender email addresses
            recent_corrections: Recent category corrections for learning

        Returns:
            CategorizationResult with category, confidence, and reasoning
        """
        # Check VIP first (instant FOCUS)
        if vip_senders and email.get("from_address") in vip_senders:
            return CategorizationResult(
                category="FOCUS",
                confidence=1.0,
                reasoning="Sender is on VIP list",
            )

        # Build prompt
        prompt = CATEGORIZE_PROMPT.format(
            user_context=format_user_context(user_profile or {}),
            vip_senders=format_vip_senders(vip_senders or []),
            recent_corrections=format_recent_corrections(recent_corrections or []),
            from_address=email.get("from_address", "unknown"),
            from_name=email.get("from_name", ""),
            to_addresses=", ".join(email.get("to_addresses", [])),
            cc_addresses=", ".join(email.get("cc_addresses", [])),
            subject=email.get("subject", "(no subject)"),
            received_at=email.get("received_at", ""),
            snippet=email.get("snippet", ""),
            body_text=self._truncate_body(email.get("body_text", "")),
        )

        # Call LLM
        response = await self.client.chat_completion(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.3,  # Lower temperature for consistent categorization
        )

        # Parse response
        content = self.client.get_content(response)
        return self._parse_categorization(content)

    async def categorize_batch(
        self,
        emails: List[Dict[str, Any]],
        user_profile: Optional[Dict[str, Any]] = None,
        vip_senders: Optional[List[str]] = None,
        recent_corrections: Optional[List[Dict[str, Any]]] = None,
    ) -> List[Dict[str, Any]]:
        """Categorize a batch of emails efficiently.

        Args:
            emails: List of email data
            user_profile: User's profile for context
            vip_senders: List of VIP sender email addresses
            recent_corrections: Recent category corrections for learning

        Returns:
            List of categorization results with gmail_id
        """
        if not emails:
            return []

        # Pre-filter VIP emails
        results = []
        non_vip_emails = []

        for email in emails:
            if vip_senders and email.get("from_address") in vip_senders:
                results.append({
                    "gmail_id": email.get("gmail_id"),
                    "category": "FOCUS",
                    "confidence": 1.0,
                    "reasoning": "Sender is on VIP list",
                })
            else:
                non_vip_emails.append(email)

        if not non_vip_emails:
            return results

        # Prepare batch for LLM (limit to prevent token overflow)
        batch_size = 10
        for i in range(0, len(non_vip_emails), batch_size):
            batch = non_vip_emails[i : i + batch_size]
            batch_results = await self._categorize_batch_chunk(
                batch, user_profile, vip_senders, recent_corrections
            )
            results.extend(batch_results)

        return results

    async def _categorize_batch_chunk(
        self,
        emails: List[Dict[str, Any]],
        user_profile: Optional[Dict[str, Any]],
        vip_senders: Optional[List[str]],
        recent_corrections: Optional[List[Dict[str, Any]]],
    ) -> List[Dict[str, Any]]:
        """Categorize a chunk of emails in one LLM call."""
        # Format emails for batch prompt
        emails_json = json.dumps(
            [
                {
                    "gmail_id": e.get("gmail_id"),
                    "from": f"{e.get('from_address')} ({e.get('from_name', '')})",
                    "subject": e.get("subject", "(no subject)"),
                    "snippet": e.get("snippet", "")[:200],
                }
                for e in emails
            ],
            indent=2,
        )

        prompt = BATCH_CATEGORIZE_PROMPT.format(
            user_context=format_user_context(user_profile or {}),
            vip_senders=format_vip_senders(vip_senders or []),
            recent_corrections=format_recent_corrections(recent_corrections or []),
            emails_json=emails_json,
        )

        try:
            response = await self.client.chat_completion(
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.3,
            )

            content = self.client.get_content(response)
            return self._parse_batch_categorization(content, emails)

        except Exception as e:
            # Fallback: categorize individually on batch failure
            print(f"Batch categorization failed: {e}, falling back to individual")
            results = []
            for email in emails:
                try:
                    result = await self.categorize_email(
                        email, user_profile, vip_senders, recent_corrections
                    )
                    results.append({
                        "gmail_id": email.get("gmail_id"),
                        **result,
                    })
                except Exception:
                    # Default to REVIEW on failure
                    results.append({
                        "gmail_id": email.get("gmail_id"),
                        "category": "REVIEW",
                        "confidence": 0.5,
                        "reasoning": "Categorization failed, defaulting to REVIEW",
                    })
            return results

    def _truncate_body(self, body: str, max_chars: int = 2000) -> str:
        """Truncate email body to prevent token overflow."""
        if len(body) <= max_chars:
            return body
        return body[:max_chars] + "... [truncated]"

    def _parse_categorization(self, content: str) -> CategorizationResult:
        """Parse LLM response into CategorizationResult."""
        try:
            # Try to extract JSON from response
            content = content.strip()
            if content.startswith("```"):
                content = content.split("```")[1]
                if content.startswith("json"):
                    content = content[4:]

            data = json.loads(content)

            category = data.get("category", "REVIEW").upper()
            if category not in ("FOCUS", "REVIEW", "JUNK"):
                category = "REVIEW"

            return CategorizationResult(
                category=category,
                confidence=min(1.0, max(0.0, float(data.get("confidence", 0.7)))),
                reasoning=str(data.get("reasoning", ""))[:500],
            )

        except (json.JSONDecodeError, ValueError, KeyError) as e:
            # Default to REVIEW on parse failure
            return CategorizationResult(
                category="REVIEW",
                confidence=0.5,
                reasoning=f"Parse error: {str(e)[:100]}",
            )

    def _parse_batch_categorization(
        self,
        content: str,
        original_emails: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Parse batch LLM response."""
        try:
            content = content.strip()
            if content.startswith("```"):
                content = content.split("```")[1]
                if content.startswith("json"):
                    content = content[4:]

            data = json.loads(content)

            if not isinstance(data, list):
                raise ValueError("Expected array response")

            # Create lookup for results
            results_map = {}
            for item in data:
                gmail_id = item.get("gmail_id")
                if gmail_id:
                    category = item.get("category", "REVIEW").upper()
                    if category not in ("FOCUS", "REVIEW", "JUNK"):
                        category = "REVIEW"

                    results_map[gmail_id] = {
                        "gmail_id": gmail_id,
                        "category": category,
                        "confidence": min(1.0, max(0.0, float(item.get("confidence", 0.7)))),
                        "reasoning": str(item.get("reasoning", ""))[:500],
                    }

            # Ensure all emails have results
            results = []
            for email in original_emails:
                gmail_id = email.get("gmail_id")
                if gmail_id in results_map:
                    results.append(results_map[gmail_id])
                else:
                    results.append({
                        "gmail_id": gmail_id,
                        "category": "REVIEW",
                        "confidence": 0.5,
                        "reasoning": "Not in batch response",
                    })

            return results

        except Exception as e:
            # Default all to REVIEW on failure
            return [
                {
                    "gmail_id": email.get("gmail_id"),
                    "category": "REVIEW",
                    "confidence": 0.5,
                    "reasoning": f"Batch parse error: {str(e)[:50]}",
                }
                for email in original_emails
            ]
