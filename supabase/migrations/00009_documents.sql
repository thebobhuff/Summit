-- Summit Platform: Documents Table (Drive Cache)
-- Migration: 00009_documents.sql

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

-- Indexes
CREATE INDEX idx_documents_user ON public.documents(user_id);
CREATE INDEX idx_documents_mime ON public.documents(user_id, mime_type);
CREATE INDEX idx_documents_modified ON public.documents(user_id, last_modified_at DESC);

-- Row Level Security
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own documents"
  ON public.documents
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all documents"
  ON public.documents
  FOR ALL
  TO service_role
  USING (true);
