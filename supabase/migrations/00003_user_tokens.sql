-- Summit Platform: User OAuth Tokens Table
-- Migration: 00003_user_tokens.sql

CREATE TABLE IF NOT EXISTS public.user_tokens (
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

-- Row Level Security
ALTER TABLE public.user_tokens ENABLE ROW LEVEL SECURITY;

-- Service role only - tokens should never be directly accessed by client
DROP POLICY IF EXISTS "Service role can manage tokens" ON public.user_tokens;
CREATE POLICY "Service role can manage tokens"
  ON public.user_tokens
  FOR ALL
  TO service_role
  USING (true);

-- Updated_at trigger
DROP TRIGGER IF EXISTS update_user_tokens_updated_at ON public.user_tokens;
CREATE TRIGGER update_user_tokens_updated_at
  BEFORE UPDATE ON public.user_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Comment for future encryption implementation
COMMENT ON TABLE public.user_tokens IS 'OAuth tokens - access_token and refresh_token should be encrypted in production using pgp_sym_encrypt';
