# Research: Summit Platform

**Date**: 2025-12-31
**Feature**: 001-summit-platform
**Purpose**: Resolve technical unknowns and establish best practices for implementation

## Table of Contents

1. [Google Workspace API Integration](#1-google-workspace-api-integration)
2. [Supabase with Google OAuth](#2-supabase-with-google-oauth)
3. [OpenRouter + Google Gemini Integration](#3-openrouter--google-gemini-integration)
4. [LangGraph Agent Architecture](#4-langgraph-agent-architecture)
5. [Next.js 14 PWA Implementation](#5-nextjs-14-pwa-implementation)
6. [Aceternity ShadCN Components](#6-aceternity-shadcn-components)
7. [Email Triage ML Patterns](#7-email-triage-ml-patterns)
8. [Real-time Updates with Supabase](#8-real-time-updates-with-supabase)

---

## 1. Google Workspace API Integration

### Decision
Use Google APIs Node.js Client (`googleapis`) for backend and OAuth 2.0 with refresh tokens stored server-side in Supabase.

### Rationale
- Official Google client library with TypeScript support
- Built-in token refresh handling
- Supports all required APIs (Gmail, Calendar, Drive) with consistent patterns
- Well-documented with active maintenance

### Implementation Pattern

```python
# Backend: Python with google-auth and google-api-python-client
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

class GoogleWorkspaceService:
    def __init__(self, user_tokens: dict):
        self.credentials = Credentials(
            token=user_tokens['access_token'],
            refresh_token=user_tokens['refresh_token'],
            token_uri='https://oauth2.googleapis.com/token',
            client_id=settings.GOOGLE_CLIENT_ID,
            client_secret=settings.GOOGLE_CLIENT_SECRET
        )

    def get_gmail_service(self):
        return build('gmail', 'v1', credentials=self.credentials)

    def get_calendar_service(self):
        return build('calendar', 'v3', credentials=self.credentials)

    def get_drive_service(self):
        return build('drive', 'v3', credentials=self.credentials)
```

### Required OAuth Scopes
```
https://www.googleapis.com/auth/gmail.readonly
https://www.googleapis.com/auth/gmail.send
https://www.googleapis.com/auth/gmail.modify
https://www.googleapis.com/auth/calendar.readonly
https://www.googleapis.com/auth/calendar.events
https://www.googleapis.com/auth/drive.readonly
```

### Rate Limits
- Gmail API: 250 quota units/user/second, 1 billion/day
- Calendar API: 1,000,000 queries/day
- Drive API: 1,000 queries/100 seconds/user

### Alternatives Considered
- **Direct REST calls**: More control but requires manual token management
- **Third-party libraries (nylas)**: Additional cost, unnecessary abstraction layer

---

## 2. Supabase with Google OAuth

### Decision
Use Supabase Auth with Google provider for initial auth, then store Google OAuth tokens separately for API access.

### Rationale
- Supabase Auth handles session management automatically
- Row Level Security (RLS) protects user data
- Server-side token storage with encryption meets security requirements
- Real-time subscriptions for live updates

### Implementation Pattern

```typescript
// Frontend: Supabase client setup
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// Google OAuth with additional scopes
const { data, error } = await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: {
    scopes: 'email profile https://www.googleapis.com/auth/gmail.readonly ...',
    queryParams: {
      access_type: 'offline',
      prompt: 'consent',
    },
  },
})
```

```sql
-- Token storage table with encryption
CREATE TABLE user_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token TEXT NOT NULL,  -- Encrypted via pgcrypto
  refresh_token TEXT NOT NULL, -- Encrypted via pgcrypto
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- RLS policy
ALTER TABLE user_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can only access own tokens" ON user_tokens
  FOR ALL USING (auth.uid() = user_id);
```

### Alternatives Considered
- **Store tokens in cookies**: Less secure, limited size
- **Clerk/Auth0**: Additional vendor dependency, higher cost

---

## 3. OpenRouter + Google Gemini Integration

### Decision
Use OpenRouter as the API gateway to access Google Gemini models (gemini-1.5-pro, gemini-1.5-flash).

### Rationale
- Single API for multiple model providers (future flexibility)
- Consistent request/response format
- Built-in rate limiting and retry logic
- Cost tracking and usage analytics
- Gemini offers excellent context windows (1M+ tokens) for email threads

### Implementation Pattern

```python
import httpx
from typing import AsyncGenerator

class OpenRouterClient:
    BASE_URL = "https://openrouter.ai/api/v1"

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.headers = {
            "Authorization": f"Bearer {api_key}",
            "HTTP-Referer": "https://summit.app",
            "X-Title": "Summit AI"
        }

    async def chat(
        self,
        messages: list[dict],
        model: str = "google/gemini-1.5-flash",
        temperature: float = 0.7
    ) -> dict:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.BASE_URL}/chat/completions",
                headers=self.headers,
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": temperature
                }
            )
            return response.json()
```

### Model Selection
| Use Case | Model | Rationale |
|----------|-------|-----------|
| Email Triage | gemini-1.5-flash | Fast, cost-effective for classification |
| Email Drafting | gemini-1.5-pro | Higher quality for creative writing |
| Meeting Dossiers | gemini-1.5-pro | Complex synthesis requires stronger model |
| Quick Actions | gemini-1.5-flash | Speed priority for interactive features |

### Alternatives Considered
- **Direct Gemini API**: Less flexibility for model switching
- **OpenAI**: Higher cost, smaller context windows
- **Local models**: Deployment complexity, lower quality

---

## 4. LangGraph Agent Architecture

### Decision
Use LangGraph for stateful, multi-step agent workflows with checkpointing.

### Rationale
- Built-in state management for complex agent flows
- Supports human-in-the-loop patterns (email approval)
- Checkpoint/resume for long-running processes
- Clear graph visualization for debugging

### Implementation Pattern

```python
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.sqlite import SqliteSaver
from typing import TypedDict, Annotated
import operator

class TriageState(TypedDict):
    email_id: str
    email_content: str
    sender_history: list[dict]
    category: str  # Focus, Review, Junk
    confidence: float
    reasoning: str

def analyze_sender(state: TriageState) -> TriageState:
    """Check sender against VIP list and history."""
    # Implementation
    return state

def classify_content(state: TriageState) -> TriageState:
    """Use Gemini to classify email content."""
    # Implementation
    return state

def determine_priority(state: TriageState) -> str:
    """Route based on classification confidence."""
    if state["confidence"] > 0.9:
        return "finalize"
    return "human_review"

# Build graph
workflow = StateGraph(TriageState)
workflow.add_node("analyze_sender", analyze_sender)
workflow.add_node("classify_content", classify_content)
workflow.add_node("finalize", lambda s: s)

workflow.set_entry_point("analyze_sender")
workflow.add_edge("analyze_sender", "classify_content")
workflow.add_conditional_edges("classify_content", determine_priority)
workflow.add_edge("finalize", END)

# Compile with checkpointing
memory = SqliteSaver.from_conn_string(":memory:")
triage_agent = workflow.compile(checkpointer=memory)
```

### Agent Definitions
| Agent | Purpose | Inputs | Outputs |
|-------|---------|--------|---------|
| TriageAgent | Categorize emails | Email content, sender | Category, confidence |
| DraftingAgent | Compose replies | Email thread, user prompt | Draft email |
| DossierAgent | Generate meeting briefs | Participants, calendar event | PDF-style dossier |
| SearchAgent | Find relevant docs | Query, user context | Document list |

### Alternatives Considered
- **Plain LangChain**: Less structured for complex flows
- **Custom state machine**: More code, less tooling
- **CrewAI**: Less mature, different paradigm

---

## 5. Next.js 14 PWA Implementation

### Decision
Use `@ducanh2912/next-pwa` (successor to next-pwa) for PWA capabilities with App Router.

### Rationale
- Active maintenance and App Router support
- Workbox integration for advanced caching
- Automatic service worker generation
- Good Lighthouse scores out of the box

### Implementation Pattern

```javascript
// next.config.js
const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  scope: '/',
  sw: 'sw.js',
  cacheOnFrontEndNav: true,
  reloadOnOnline: true,
  workboxOptions: {
    runtimeCaching: [
      {
        urlPattern: /^https:\/\/api\.summit\.app\/.*/i,
        handler: 'NetworkFirst',
        options: {
          cacheName: 'api-cache',
          expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 },
        },
      },
    ],
  },
})

module.exports = withPWA({
  // Next.js config
})
```

```json
// public/manifest.json
{
  "name": "Summit",
  "short_name": "Summit",
  "description": "Executive AI Productivity Suite",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#14213d",
  "theme_color": "#14213d",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

### Caching Strategy
| Resource Type | Strategy | TTL |
|---------------|----------|-----|
| Static assets | CacheFirst | 30 days |
| API responses | NetworkFirst | 1 hour |
| Email content | StaleWhileRevalidate | 5 minutes |
| User preferences | CacheFirst | 7 days |

### Alternatives Considered
- **Serwist**: Newer but less documented
- **Manual service worker**: More control but significant effort
- **Capacitor**: Overkill for PWA-only approach

---

## 6. Aceternity ShadCN Components

### Decision
Use Aceternity UI components built on ShadCN/ui with custom Tailwind theme.

### Rationale
- Modern, animated components matching "Bento Grid" aesthetic
- Built on Radix primitives for accessibility
- Tailwind-based for easy customization
- Active community and documentation

### Implementation Pattern

```typescript
// tailwind.config.ts
import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        black: {
          DEFAULT: '#000000',
          // ... shades
        },
        'prussian-blue': {
          DEFAULT: '#14213d',
          100: '#04070c',
          200: '#080d19',
          // ... full palette from spec
        },
        orange: {
          DEFAULT: '#fca311',
          // ... shades
        },
        'alabaster-grey': {
          DEFAULT: '#e5e5e5',
          // ... shades
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}

export default config
```

### Key Components to Use
| Component | Use Case |
|-----------|----------|
| BentoGrid | Dashboard layout |
| Card | Email items, task cards |
| Command (cmdk) | Global AI command bar |
| Sheet | Mobile sidebar |
| Dialog | Task creation, email compose |
| Tabs | Inbox categories |
| Skeleton | Loading states |

### Alternatives Considered
- **Pure ShadCN**: Missing animated Bento components
- **Magic UI**: Similar but less polished
- **Custom components**: Time-consuming

---

## 7. Email Triage ML Patterns

### Decision
Use LLM-based classification with few-shot prompting and user feedback loop.

### Rationale
- No training data required at launch
- Adapts to user preferences via feedback
- Gemini handles nuanced content understanding
- Simpler than traditional ML pipeline

### Implementation Pattern

```python
TRIAGE_SYSTEM_PROMPT = """You are an email triage assistant for busy executives.
Categorize emails into exactly one category:

- FOCUS: Requires immediate attention or response
  - From VIP senders (board members, investors, direct reports)
  - Time-sensitive requests or deadlines
  - Financial or legal matters

- REVIEW: Worth reading but not urgent
  - Industry news and updates
  - Team updates and FYIs
  - Non-urgent requests

- JUNK: Low priority or noise
  - Marketing emails
  - Automated notifications
  - Social media alerts

Consider the sender's importance, content urgency, and actionability.
Return JSON: {"category": "FOCUS|REVIEW|JUNK", "confidence": 0.0-1.0, "reasoning": "..."}
"""

async def triage_email(email: dict, sender_history: list) -> dict:
    messages = [
        {"role": "system", "content": TRIAGE_SYSTEM_PROMPT},
        {"role": "user", "content": f"""
Sender: {email['from']}
Subject: {email['subject']}
Preview: {email['snippet']}
Sender History: {len(sender_history)} previous emails, {sum(1 for e in sender_history if e['replied'])} replied to

Categorize this email.
"""}
    ]

    response = await openrouter.chat(messages, model="google/gemini-1.5-flash")
    return json.loads(response['choices'][0]['message']['content'])
```

### Feedback Loop
1. User moves email to different category
2. Store correction in `email_feedback` table
3. Include recent corrections in system prompt
4. Periodically update VIP sender list based on patterns

### Alternatives Considered
- **Fine-tuned classifier**: Requires training data, maintenance overhead
- **Rule-based**: Too rigid, poor generalization
- **Embedding + similarity**: More complex, less interpretable

---

## 8. Real-time Updates with Supabase

### Decision
Use Supabase Realtime with Postgres changes for live updates.

### Rationale
- Native integration with Supabase stack
- Automatic reconnection handling
- Row-level security applies to subscriptions
- WebSocket-based for low latency

### Implementation Pattern

```typescript
// Frontend: Real-time email updates
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

function useEmailSubscription(userId: string) {
  const [emails, setEmails] = useState<Email[]>([])

  useEffect(() => {
    const channel = supabase
      .channel('emails')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'emails',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setEmails((prev) => [payload.new as Email, ...prev])
          } else if (payload.eventType === 'UPDATE') {
            setEmails((prev) =>
              prev.map((e) => (e.id === payload.new.id ? payload.new as Email : e))
            )
          } else if (payload.eventType === 'DELETE') {
            setEmails((prev) => prev.filter((e) => e.id !== payload.old.id))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  return emails
}
```

### Events to Subscribe
| Table | Events | Use Case |
|-------|--------|----------|
| emails | INSERT, UPDATE | New emails, category changes |
| tasks | INSERT, UPDATE, DELETE | Task board updates |
| calendar_events | INSERT, UPDATE | Schedule changes |
| notifications | INSERT | Alert badges |

### Alternatives Considered
- **Polling**: Higher latency, more API calls
- **Server-Sent Events**: Less bidirectional capability
- **Custom WebSocket**: More infrastructure to manage

---

## Summary

All technical unknowns have been resolved. Key decisions:

| Area | Decision | Confidence |
|------|----------|------------|
| Google APIs | Python client with server-side tokens | High |
| Auth | Supabase Auth + custom token storage | High |
| AI | OpenRouter + Gemini models | High |
| Agents | LangGraph for stateful workflows | High |
| PWA | @ducanh2912/next-pwa | Medium |
| UI | Aceternity ShadCN + custom theme | High |
| ML | LLM classification with feedback | High |
| Real-time | Supabase Realtime | High |

Ready for Phase 1: Data Model & Contracts.
