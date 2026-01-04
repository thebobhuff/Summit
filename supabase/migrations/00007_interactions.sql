-- Summit Platform: Interactions Table (AI Context)
-- Migration: 00007_interactions.sql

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

-- Indexes for common queries
CREATE INDEX idx_interactions_user_contact ON public.interactions(user_id, contact_email);
CREATE INDEX idx_interactions_occurred ON public.interactions(user_id, occurred_at DESC);
CREATE INDEX idx_interactions_type ON public.interactions(user_id, interaction_type);

-- Vector index for semantic search (IVFFlat for performance)
CREATE INDEX idx_interactions_embedding ON public.interactions
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Row Level Security
ALTER TABLE public.interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own interactions"
  ON public.interactions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all interactions"
  ON public.interactions
  FOR ALL
  TO service_role
  USING (true);
