-- Summit Platform: Emails Table
-- Migration: 00004_emails.sql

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

-- Indexes for common queries
CREATE INDEX idx_emails_user_category ON public.emails(user_id, category);
CREATE INDEX idx_emails_user_received ON public.emails(user_id, received_at DESC);
CREATE INDEX idx_emails_thread ON public.emails(thread_id);
CREATE INDEX idx_emails_from ON public.emails(from_address);
CREATE INDEX idx_emails_user_unread ON public.emails(user_id, is_read) WHERE is_read = FALSE;

-- Row Level Security
ALTER TABLE public.emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own emails"
  ON public.emails
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own emails"
  ON public.emails
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all emails"
  ON public.emails
  FOR ALL
  TO service_role
  USING (true);

-- Updated_at trigger
CREATE TRIGGER update_emails_updated_at
  BEFORE UPDATE ON public.emails
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
