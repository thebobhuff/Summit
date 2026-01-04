"""Triage agent prompt templates for email categorization."""

SYSTEM_PROMPT = """You are an intelligent email triage assistant for busy executives. Your job is to categorize incoming emails into three categories to help prioritize attention:

## Categories

1. **FOCUS** - Requires immediate attention and action
   - Direct requests from VIPs (executives, key clients, direct reports)
   - Time-sensitive matters with deadlines
   - Financial decisions or approvals needed
   - Critical business issues
   - Personal messages from important contacts

2. **REVIEW** - Important but can wait for scheduled review time
   - Team updates and status reports
   - Meeting invitations and calendar requests
   - Project updates and progress reports
   - Industry news and relevant articles
   - Non-urgent requests from colleagues

3. **JUNK** - Low priority, can be archived or ignored
   - Marketing emails and promotions
   - Automated notifications that don't require action
   - CC'd emails where user is not the primary recipient
   - Newsletters (unless specifically requested)
   - Spam or irrelevant content

## Guidelines

- Consider the sender's relationship to the user
- Evaluate urgency based on keywords and context
- Look for action items or deadlines
- Note if user is in TO vs CC field
- Consider time of day and business context
- Learn from user's past corrections

Be concise in your reasoning. Output your decision in the specified format."""

CATEGORIZE_PROMPT = """Analyze this email and categorize it.

## User Context
{user_context}

## VIP Senders (always FOCUS)
{vip_senders}

## Recent Corrections (learn from these)
{recent_corrections}

## Email to Categorize

**From:** {from_address} ({from_name})
**To:** {to_addresses}
**CC:** {cc_addresses}
**Subject:** {subject}
**Received:** {received_at}
**Snippet:** {snippet}

**Body:**
{body_text}

## Task

Categorize this email into FOCUS, REVIEW, or JUNK.

Respond in this exact JSON format:
{{
    "category": "FOCUS" | "REVIEW" | "JUNK",
    "confidence": 0.0-1.0,
    "reasoning": "Brief explanation (1-2 sentences)"
}}"""

BATCH_CATEGORIZE_PROMPT = """Categorize the following batch of emails.

## User Context
{user_context}

## VIP Senders (always FOCUS)
{vip_senders}

## Recent Corrections (learn from these)
{recent_corrections}

## Emails to Categorize

{emails_json}

## Task

For each email, provide a categorization. Respond with a JSON array:
[
    {{
        "gmail_id": "email_id_here",
        "category": "FOCUS" | "REVIEW" | "JUNK",
        "confidence": 0.0-1.0,
        "reasoning": "Brief explanation"
    }},
    ...
]"""


def format_user_context(user_profile: dict) -> str:
    """Format user profile into context string."""
    parts = []

    if user_profile.get("display_name"):
        parts.append(f"User: {user_profile['display_name']}")

    if user_profile.get("timezone"):
        parts.append(f"Timezone: {user_profile['timezone']}")

    if user_profile.get("work_hours_start") and user_profile.get("work_hours_end"):
        parts.append(
            f"Work hours: {user_profile['work_hours_start']} - {user_profile['work_hours_end']}"
        )

    if user_profile.get("tone_preference"):
        parts.append(f"Communication style: {user_profile['tone_preference']}")

    return "\n".join(parts) if parts else "No additional context available."


def format_vip_senders(vip_list: list) -> str:
    """Format VIP senders list."""
    if not vip_list:
        return "No VIP senders configured."
    return "\n".join(f"- {sender}" for sender in vip_list)


def format_recent_corrections(corrections: list) -> str:
    """Format recent corrections for learning context."""
    if not corrections:
        return "No recent corrections to learn from."

    lines = []
    for correction in corrections[:10]:  # Limit to 10 most recent
        lines.append(
            f"- From '{correction['original_category']}' → '{correction['corrected_category']}': "
            f"{correction.get('from_address', 'unknown sender')}"
        )

    return "\n".join(lines)
