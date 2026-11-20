ALTER TABLE email_contact_profiles ADD COLUMN email_ciphertext TEXT;
ALTER TABLE email_contact_profiles ADD COLUMN email_nonce TEXT;
ALTER TABLE email_contact_profiles ADD COLUMN encryption_key_version TEXT;
ALTER TABLE email_contact_profiles ADD COLUMN marketing_consent_at TEXT;
ALTER TABLE email_contact_profiles ADD COLUMN unsubscribe_token_hash TEXT;

CREATE TABLE IF NOT EXISTS email_campaign_recipients (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES email_campaign_schedules(campaign_id),
  recipient_hash TEXT NOT NULL,
  recipient_ciphertext TEXT NOT NULL,
  recipient_nonce TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued','sent','suppressed','bounced','complained','failed')),
  provider_message_id TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(campaign_id,recipient_hash)
);
CREATE INDEX IF NOT EXISTS idx_email_campaign_recipients_status ON email_campaign_recipients(campaign_id,status);

CREATE TABLE IF NOT EXISTS email_campaign_events (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES email_campaign_schedules(campaign_id),
  event_type TEXT NOT NULL,
  event_at TEXT NOT NULL,
  actor TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_email_campaign_events_campaign ON email_campaign_events(campaign_id,event_at);
CREATE TRIGGER IF NOT EXISTS email_campaign_events_no_update BEFORE UPDATE ON email_campaign_events
BEGIN SELECT RAISE(ABORT, 'email_campaign_events is append-only'); END;
CREATE TRIGGER IF NOT EXISTS email_campaign_events_no_delete BEFORE DELETE ON email_campaign_events
BEGIN SELECT RAISE(ABORT, 'email_campaign_events is append-only'); END;
