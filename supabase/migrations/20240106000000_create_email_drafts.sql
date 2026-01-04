-- Email drafts table for AI-generated email responses
CREATE TABLE IF NOT EXISTS email_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reply_to_email_id UUID REFERENCES emails(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    tone TEXT DEFAULT 'semiformal',
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'discarded')),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_email_drafts_user ON email_drafts(user_id);
CREATE INDEX IF NOT EXISTS idx_email_drafts_reply_to ON email_drafts(reply_to_email_id);
CREATE INDEX IF NOT EXISTS idx_email_drafts_status ON email_drafts(status);

-- RLS policies
ALTER TABLE email_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY email_drafts_user_policy ON email_drafts
    FOR ALL USING (user_id = auth.uid());

-- Update trigger
CREATE TRIGGER email_drafts_updated_at
    BEFORE UPDATE ON email_drafts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();
