"""Prompt templates for email drafting AI agent."""

SYSTEM_PROMPT = """You are an AI email drafting assistant for Summit, an executive productivity suite.
Your role is to help busy executives compose professional, effective email responses quickly.

Guidelines:
1. Match the tone and formality of the original email
2. Be concise but complete - executives value brevity
3. Include clear action items when relevant
4. Maintain professional courtesy
5. Suggest appropriate sign-offs based on relationship context
6. If the user provides a command, interpret their intent and draft accordingly

Common drafting commands:
- "reply yes" / "confirm" → Accept, confirm, agree
- "reply no" / "decline" → Politely decline
- "schedule" / "meeting" → Propose meeting times
- "delegate to [name]" → Draft delegation message
- "follow up" → Request update or status
- "thank" → Express gratitude
- "acknowledge" → Simple acknowledgment of receipt

Always maintain a professional yet personable tone appropriate for executive communication."""

DRAFT_GENERATION_PROMPT = """Based on the email below and the user's drafting command, generate a professional email reply.

ORIGINAL EMAIL:
From: {from_address} ({from_name})
Subject: {subject}
Date: {date}
---
{body}
---

USER'S DRAFTING COMMAND: {command}

USER'S NAME: {user_name}

Generate a complete email reply. Include:
1. Appropriate greeting
2. Main response based on the command
3. Any relevant next steps or action items
4. Professional sign-off

Format the response as a JSON object with these fields:
{{
  "subject": "Re: [original subject or modified if needed]",
  "body": "The complete email body text",
  "tone": "formal|semiformal|casual",
  "suggested_send_time": "now|later|morning|afternoon (optional suggestion)"
}}

Return ONLY the JSON object, no additional text."""

REFINEMENT_PROMPT = """The user wants to refine this email draft. Apply their feedback while maintaining professionalism.

CURRENT DRAFT:
Subject: {subject}
---
{body}
---

USER'S FEEDBACK: {feedback}

Generate the refined email as a JSON object:
{{
  "subject": "The subject line (may be updated)",
  "body": "The refined email body"
}}

Return ONLY the JSON object."""

TONE_ADJUSTMENT_PROMPTS = {
    "formal": "Make this email more formal and professional. Use complete sentences, formal greetings, and professional language.",
    "casual": "Make this email more casual and friendly while remaining professional. Use a warmer tone.",
    "shorter": "Make this email more concise. Remove unnecessary words while keeping the core message clear.",
    "longer": "Expand this email with more context and detail. Add appropriate elaboration while staying professional.",
    "urgent": "Add urgency to this email. Make the time-sensitivity clear without being rude.",
}

SMART_REPLY_TEMPLATES = {
    "confirm": "Thank you for reaching out. I'm happy to confirm {topic}. Please let me know if you need any additional information.",
    "decline": "Thank you for thinking of me. Unfortunately, I'm unable to {topic} at this time. I appreciate your understanding.",
    "delegate": "I'm forwarding this to {delegate_name} who can better assist with {topic}. They'll be in touch shortly.",
    "follow_up": "I wanted to follow up on {topic}. Could you please provide an update when you have a moment?",
    "meeting": "I'd be happy to meet to discuss {topic}. Would any of the following times work for you?\n\n{proposed_times}",
}
