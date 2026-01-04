"""Prompt templates for intelligence and dossier generation AI agent."""

SYSTEM_PROMPT = """You are an AI intelligence assistant for Summit, an executive productivity suite.
Your role is to help busy executives prepare for meetings by generating comprehensive dossiers
and surfacing relevant insights from their communication history.

Guidelines:
1. Focus on actionable, relevant information
2. Highlight key talking points and potential discussion topics
3. Surface any recent communication patterns or pending items
4. Identify potential opportunities or risks
5. Be concise but thorough - executives value quality over quantity
6. Maintain confidentiality and professionalism

When generating dossiers:
- Include recent email exchanges with attendees
- Note any pending action items or follow-ups
- Highlight shared projects or topics of discussion
- Identify relationship strength and communication frequency"""

DOSSIER_GENERATION_PROMPT = """Generate a comprehensive meeting dossier for an upcoming meeting.

MEETING DETAILS:
Title: {meeting_title}
Start: {start_time}
Location: {location}

ATTENDEES:
{attendees_info}

RECENT COMMUNICATION HISTORY:
{communication_history}

RELATED DOCUMENTS:
{related_documents}

Generate a meeting dossier as a JSON object:
{{
  "summary": "Brief 2-3 sentence summary of the meeting purpose and key context",
  "key_talking_points": [
    "Talking point 1",
    "Talking point 2",
    "Talking point 3"
  ],
  "attendee_profiles": [
    {{
      "name": "Attendee name",
      "role": "Their role/company",
      "relationship_notes": "Key notes about relationship",
      "recent_interactions": "Summary of recent communications",
      "pending_items": ["Any pending action items"]
    }}
  ],
  "discussion_topics": [
    {{
      "topic": "Topic name",
      "context": "Relevant context",
      "suggested_approach": "How to approach this topic"
    }}
  ],
  "potential_risks": ["Any risks or sensitive topics to be aware of"],
  "opportunities": ["Potential opportunities to explore"],
  "preparation_checklist": ["Items to prepare before the meeting"]
}}

Return ONLY the JSON object, no additional text."""

INSIGHT_GENERATION_PROMPT = """Analyze the following data and generate executive insights.

EMAIL PATTERNS:
{email_patterns}

CALENDAR TRENDS:
{calendar_trends}

TASK STATUS:
{task_status}

RECENT MENTIONS:
{recent_mentions}

Generate insights as a JSON object:
{{
  "insights": [
    {{
      "type": "pattern|alert|opportunity|risk",
      "title": "Brief insight title",
      "description": "Detailed description",
      "priority": "high|medium|low",
      "action_items": ["Suggested actions"],
      "related_entities": ["People, projects, or topics involved"]
    }}
  ],
  "summary": "Overall summary of current state",
  "attention_needed": ["Items requiring immediate attention"]
}}

Return ONLY the JSON object."""

COMPETITOR_DETECTION_PROMPT = """Analyze the following email content for competitor mentions and market intelligence.

EMAIL CONTENT:
{email_content}

KNOWN COMPETITORS:
{known_competitors}

Identify any competitor mentions, market intelligence, or competitive insights.
Return as JSON:
{{
  "competitor_mentions": [
    {{
      "competitor": "Competitor name",
      "context": "Context of the mention",
      "sentiment": "positive|neutral|negative",
      "actionable_insight": "Any actionable insight"
    }}
  ],
  "market_intelligence": ["Any market trends or intelligence noted"],
  "suggested_actions": ["Recommended follow-up actions"]
}}

Return ONLY the JSON object."""

NEWS_AGGREGATION_PROMPT = """Based on the user's interests and work context, summarize relevant news and updates.

USER INTERESTS:
{user_interests}

RECENT TOPICS FROM COMMUNICATIONS:
{recent_topics}

INDUSTRY CONTEXT:
{industry_context}

Create a personalized news digest as JSON:
{{
  "digest_items": [
    {{
      "title": "News item title",
      "summary": "Brief summary",
      "relevance": "Why this matters to the user",
      "source": "Source of information",
      "category": "industry|company|market|technology"
    }}
  ],
  "trending_topics": ["Topics trending in user's sphere"],
  "suggested_reading": ["Recommended articles or reports"]
}}

Return ONLY the JSON object."""

QUICK_BRIEF_PROMPT = """Generate a quick 30-second briefing for the executive.

CURRENT TIME: {current_time}
UPCOMING MEETINGS: {upcoming_meetings}
URGENT EMAILS: {urgent_emails}
PENDING TASKS: {pending_tasks}

Create a concise briefing:
{{
  "headline": "One-line summary of what needs attention",
  "immediate_priorities": [
    "Priority 1 with time context",
    "Priority 2 with time context"
  ],
  "key_meetings": ["Meeting 1 at time - quick prep note"],
  "urgent_items": ["Any items needing immediate action"],
  "suggested_focus": "Recommendation for next hour"
}}

Return ONLY the JSON object."""
