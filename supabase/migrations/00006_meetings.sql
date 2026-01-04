-- Summit Platform: Meetings Table
-- Migration: 00006_meetings.sql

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

-- Indexes for common queries
CREATE INDEX idx_meetings_user_time ON public.meetings(user_id, start_time);
-- Removed idx_meetings_user_date as casting timestamptz to date is not immutable
CREATE INDEX idx_meetings_conflicts ON public.meetings(user_id, has_conflict) WHERE has_conflict = TRUE;
CREATE INDEX idx_meetings_calendar ON public.meetings(user_id, calendar_id);

-- Row Level Security
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own meetings"
  ON public.meetings
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own meetings"
  ON public.meetings
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all meetings"
  ON public.meetings
  FOR ALL
  TO service_role
  USING (true);

-- Updated_at trigger
CREATE TRIGGER update_meetings_updated_at
  BEFORE UPDATE ON public.meetings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Add foreign key constraints for tasks after meetings table exists
ALTER TABLE public.tasks
  ADD CONSTRAINT fk_tasks_source_email
  FOREIGN KEY (source_email_id)
  REFERENCES public.emails(id)
  ON DELETE SET NULL;

ALTER TABLE public.tasks
  ADD CONSTRAINT fk_tasks_source_meeting
  FOREIGN KEY (source_meeting_id)
  REFERENCES public.meetings(id)
  ON DELETE SET NULL;
