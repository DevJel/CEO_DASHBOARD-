ALTER TABLE email_cases ADD COLUMN response_message_id TEXT;
ALTER TABLE email_campaign_schedules ADD COLUMN department_signal_hash TEXT;

CREATE TABLE IF NOT EXISTS email_unsubscribe_tokens (
  token_hash TEXT PRIMARY KEY,
  sender_hash TEXT NOT NULL,
  campaign_id TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  used_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','used','revoked'))
);
CREATE INDEX IF NOT EXISTS idx_email_unsubscribe_sender ON email_unsubscribe_tokens(sender_hash,status);
CREATE TRIGGER IF NOT EXISTS email_unsubscribe_tokens_no_delete BEFORE DELETE ON email_unsubscribe_tokens
BEGIN SELECT RAISE(ABORT, 'email_unsubscribe_tokens is append-only'); END;
