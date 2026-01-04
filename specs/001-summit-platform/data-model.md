# Data Model: Summit Platform

**Date**: 2025-12-31
**Feature**: 001-summit-platform
**Database**: Supabase (PostgreSQL)

## Entity Relationship Diagram

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│    User     │────<│    Task     │     │   Email     │
│             │     │             │>────│             │
│  id (PK)    │     │  id (PK)    │     │  id (PK)    │
│  email      │     │  user_id    │     │  user_id    │
│  preferences│     │  source_id  │────>│  gmail_id   │
└─────────────┘     └─────────────┘     └─────────────┘
       │                   │                   │
       │                   │                   │
       ▼                   ▼                   ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│ UserTokens  │     │   Meeting   │     │ Interaction │
│             │     │             │     │             │
│  id (PK)    │     │  id (PK)    │     │  id (PK)    │
│  user_id    │     │  user_id    │     │  user_id    │
│  access_tkn │     │  google_id  │     │  email_id   │
│  refresh_tkn│     │  dossier    │     │  embedding  │
└─────────────┘     └─────────────┘     └─────────────┘
```

## Tables

### 1. users (extends Supabase auth.users)

Supabase Auth handles core user data. This table extends with app-specific fields.

```sql
CREATE TABLE public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  timezone TEXT DEFAULT 'UTC',
  work_hours_start TIME DEFAULT '09:00',
  work_hours_end TIME DEFAULT '17:00',
  tone_preference TEXT DEFAULT 'professional' CHECK (tone_preference IN ('professional', 'friendly', 'concise', 'formal')),
  vip_senders TEXT[] DEFAULT '{}',
  onboarding_completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- RLS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.user_profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.user_profiles FOR UPDATE USING (auth.uid() = id);
```

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK, FK to auth.users | User identifier |
| display_name | TEXT | | User's display name |
| avatar_url | TEXT | | Profile picture URL |
| timezone | TEXT | DEFAULT 'UTC' | User's timezone for scheduling |
| work_hours_start | TIME | DEFAULT '09:00' | Start of work day |
| work_hours_end | TIME | DEFAULT '17:00' | End of work day |
| tone_preference | TEXT | ENUM | AI drafting tone preference |
| vip_senders | TEXT[] | DEFAULT '{}' | Email addresses of important senders |
| onboarding_completed | BOOLEAN | DEFAULT FALSE | Has user completed setup |

### 2. user_tokens

Stores encrypted OAuth tokens for Google Workspace access.

```sql
CREATE TABLE public.user_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'google',
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  token_type TEXT DEFAULT 'Bearer',
  expires_at TIMESTAMPTZ NOT NULL,
  scopes TEXT[] NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, provider)
);

-- RLS
ALTER TABLE public.user_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own tokens" ON public.user_tokens FOR ALL USING (auth.uid() = user_id);

-- Note: In production, encrypt access_token and refresh_token using pgcrypto
-- ALTER TABLE user_tokens ADD COLUMN access_token_encrypted BYTEA;
-- Use pgp_sym_encrypt/pgp_sym_decrypt with server-side key
```

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK | Token record ID |
| user_id | UUID | FK, NOT NULL | Owner user |
| provider | TEXT | DEFAULT 'google' | OAuth provider |
| access_token | TEXT | NOT NULL | Encrypted access token |
| refresh_token | TEXT | NOT NULL | Encrypted refresh token |
| expires_at | TIMESTAMPTZ | NOT NULL | Token expiration time |
| scopes | TEXT[] | NOT NULL | Granted OAuth scopes |

### 3. emails

Cached email data from Gmail for triage and display.

```sql
CREATE TABLE public.emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  gmail_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  from_address TEXT NOT NULL,
  from_name TEXT,
  to_addresses TEXT[] NOT NULL,
  cc_addresses TEXT[] DEFAULT '{}',
  subject TEXT,
  snippet TEXT,
  body_text TEXT,
  body_html TEXT,
  received_at TIMESTAMPTZ NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  is_starred BOOLEAN DEFAULT FALSE,
  is_archived BOOLEAN DEFAULT FALSE,
  category TEXT DEFAULT 'REVIEW' CHECK (category IN ('FOCUS', 'REVIEW', 'JUNK')),
  category_confidence FLOAT,
  category_reasoning TEXT,
  labels TEXT[] DEFAULT '{}',
  has_attachments BOOLEAN DEFAULT FALSE,
  attachment_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, gmail_id)
);

-- Indexes
CREATE INDEX idx_emails_user_category ON public.emails(user_id, category);
CREATE INDEX idx_emails_user_received ON public.emails(user_id, received_at DESC);
CREATE INDEX idx_emails_thread ON public.emails(thread_id);
CREATE INDEX idx_emails_from ON public.emails(from_address);

-- RLS
ALTER TABLE public.emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own emails" ON public.emails FOR ALL USING (auth.uid() = user_id);
```

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK | Internal email ID |
| user_id | UUID | FK, NOT NULL | Owner user |
| gmail_id | TEXT | NOT NULL, UNIQUE per user | Gmail message ID |
| thread_id | TEXT | NOT NULL | Gmail thread ID |
| from_address | TEXT | NOT NULL | Sender email |
| from_name | TEXT | | Sender display name |
| to_addresses | TEXT[] | NOT NULL | Recipients |
| subject | TEXT | | Email subject |
| snippet | TEXT | | Preview text |
| body_text | TEXT | | Plain text body |
| body_html | TEXT | | HTML body |
| received_at | TIMESTAMPTZ | NOT NULL | When received |
| category | TEXT | ENUM | Triage category (FOCUS/REVIEW/JUNK) |
| category_confidence | FLOAT | | AI confidence score |

### 4. tasks

Unified task management from multiple sources.

```sql
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'done', 'waiting');
CREATE TYPE task_source AS ENUM ('manual', 'email', 'meeting');

CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status task_status DEFAULT 'todo',
  priority INTEGER DEFAULT 3 CHECK (priority >= 1 AND priority <= 5),
  due_date DATE,
  due_time TIME,
  source task_source DEFAULT 'manual',
  source_email_id UUID REFERENCES public.emails(id) ON DELETE SET NULL,
  source_meeting_id UUID REFERENCES public.meetings(id) ON DELETE SET NULL,
  delegated_to TEXT,
  delegated_at TIMESTAMPTZ,
  calendar_event_id TEXT,
  position INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_tasks_user_status ON public.tasks(user_id, status);
CREATE INDEX idx_tasks_user_due ON public.tasks(user_id, due_date);
CREATE INDEX idx_tasks_position ON public.tasks(user_id, status, position);

-- RLS
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own tasks" ON public.tasks FOR ALL USING (auth.uid() = user_id);
```

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK | Task ID |
| user_id | UUID | FK, NOT NULL | Owner user |
| title | TEXT | NOT NULL | Task title |
| description | TEXT | | Detailed description |
| status | ENUM | DEFAULT 'todo' | todo/in_progress/done/waiting |
| priority | INTEGER | 1-5, DEFAULT 3 | 1=highest, 5=lowest |
| due_date | DATE | | Due date |
| source | ENUM | DEFAULT 'manual' | manual/email/meeting |
| source_email_id | UUID | FK | Link to source email |
| source_meeting_id | UUID | FK | Link to source meeting |
| delegated_to | TEXT | | Email of delegatee |
| calendar_event_id | TEXT | | Google Calendar event ID if blocked |

### 5. meetings

Calendar events with dossier data.

```sql
CREATE TABLE public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  google_event_id TEXT NOT NULL,
  calendar_id TEXT DEFAULT 'primary',
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  meeting_link TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  is_all_day BOOLEAN DEFAULT FALSE,
  attendees JSONB DEFAULT '[]',
  organizer_email TEXT,
  status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'tentative', 'cancelled')),
  has_conflict BOOLEAN DEFAULT FALSE,
  dossier_generated_at TIMESTAMPTZ,
  dossier_content JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, google_event_id)
);

-- Indexes
CREATE INDEX idx_meetings_user_time ON public.meetings(user_id, start_time);
CREATE INDEX idx_meetings_conflicts ON public.meetings(user_id, has_conflict) WHERE has_conflict = TRUE;

-- RLS
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own meetings" ON public.meetings FOR ALL USING (auth.uid() = user_id);
```

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK | Meeting ID |
| user_id | UUID | FK, NOT NULL | Owner user |
| google_event_id | TEXT | NOT NULL, UNIQUE per user | Google Calendar event ID |
| title | TEXT | NOT NULL | Meeting title |
| start_time | TIMESTAMPTZ | NOT NULL | Start datetime |
| end_time | TIMESTAMPTZ | NOT NULL | End datetime |
| attendees | JSONB | DEFAULT '[]' | [{email, name, response}] |
| has_conflict | BOOLEAN | DEFAULT FALSE | Overlaps with another event |
| dossier_content | JSONB | | AI-generated meeting brief |

### 6. interactions

Historical context for AI personalization.

```sql
CREATE TABLE public.interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_email TEXT NOT NULL,
  contact_name TEXT,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN ('email_sent', 'email_received', 'meeting', 'task_delegated')),
  summary TEXT,
  sentiment TEXT CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  topics TEXT[] DEFAULT '{}',
  reference_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL,
  embedding VECTOR(1536),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_interactions_user_contact ON public.interactions(user_id, contact_email);
CREATE INDEX idx_interactions_occurred ON public.interactions(user_id, occurred_at DESC);
CREATE INDEX idx_interactions_embedding ON public.interactions USING ivfflat (embedding vector_cosine_ops);

-- RLS
ALTER TABLE public.interactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own interactions" ON public.interactions FOR SELECT USING (auth.uid() = user_id);
```

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| id | UUID | PK | Interaction ID |
| user_id | UUID | FK, NOT NULL | Owner user |
| contact_email | TEXT | NOT NULL | Other party's email |
| interaction_type | TEXT | ENUM | Type of interaction |
| summary | TEXT | | AI-generated summary |
| sentiment | TEXT | ENUM | Detected sentiment |
| topics | TEXT[] | | Extracted topics |
| embedding | VECTOR(1536) | | For semantic search |
| occurred_at | TIMESTAMPTZ | NOT NULL | When interaction happened |

### 7. email_feedback

User corrections for ML improvement.

```sql
CREATE TABLE public.email_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email_id UUID NOT NULL REFERENCES public.emails(id) ON DELETE CASCADE,
  original_category TEXT NOT NULL,
  corrected_category TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for recent feedback in prompts
CREATE INDEX idx_feedback_user_recent ON public.email_feedback(user_id, created_at DESC);

-- RLS
ALTER TABLE public.email_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own feedback" ON public.email_feedback FOR ALL USING (auth.uid() = user_id);
```

### 8. documents (cached Drive references)

```sql
CREATE TABLE public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  drive_id TEXT NOT NULL,
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  web_view_link TEXT,
  icon_link TEXT,
  last_modified_at TIMESTAMPTZ,
  cached_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, drive_id)
);

-- RLS
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own documents" ON public.documents FOR ALL USING (auth.uid() = user_id);
```

## State Transitions

### Task Status

```
                ┌─────────────┐
                │             │
                ▼             │
    ┌──────┐  start   ┌───────────────┐
    │ todo │ ───────> │  in_progress  │
    └──────┘          └───────────────┘
        │                    │
        │ delegate           │ complete
        ▼                    ▼
    ┌─────────┐         ┌──────┐
    │ waiting │ ──────> │ done │
    └─────────┘  reply  └──────┘
```

### Email Category

```
    [New Email]
         │
         ▼
    ┌─────────────────┐
    │  Triage Agent   │
    │  categorizes    │
    └─────────────────┘
         │
    ┌────┴────┬────────┐
    ▼         ▼        ▼
  FOCUS    REVIEW    JUNK
    │         │        │
    └────┬────┴────────┘
         │ User correction
         ▼
    [email_feedback recorded]
         │
         ▼
    [New category applied]
```

## Data Retention

| Table | Retention | Cleanup Strategy |
|-------|-----------|------------------|
| emails | 12 months | Delete emails older than 12 months daily |
| interactions | 12 months | Delete with related emails |
| tasks | Indefinite | User can archive completed tasks |
| meetings | 6 months past | Delete past meetings older than 6 months |
| email_feedback | 6 months | Aggregate patterns, delete raw feedback |

## Migration Strategy

1. Enable pgvector extension for embeddings
2. Create tables in dependency order (users first, then referencing tables)
3. Set up RLS policies before inserting data
4. Create indexes after initial data load for performance

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";
```
