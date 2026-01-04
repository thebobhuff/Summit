-- Summit Platform: Email Feedback Table (ML Training)
-- Migration: 00008_email_feedback.sql

CREATE TABLE public.email_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email_id UUID NOT NULL REFERENCES public.emails(id) ON DELETE CASCADE,
  original_category TEXT NOT NULL CHECK (original_category IN ('FOCUS', 'REVIEW', 'JUNK')),
  corrected_category TEXT NOT NULL CHECK (corrected_category IN ('FOCUS', 'REVIEW', 'JUNK')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for fetching recent feedback for prompt context
CREATE INDEX idx_feedback_user_recent ON public.email_feedback(user_id, created_at DESC);
CREATE INDEX idx_feedback_categories ON public.email_feedback(user_id, original_category, corrected_category);

-- Row Level Security
ALTER TABLE public.email_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own feedback"
  ON public.email_feedback
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own feedback"
  ON public.email_feedback
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage all feedback"
  ON public.email_feedback
  FOR ALL
  TO service_role
  USING (true);
