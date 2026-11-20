ALTER TABLE email_cases ADD COLUMN identity_check_status TEXT NOT NULL DEFAULT 'required';
CREATE TABLE IF NOT EXISTS email_verified_contacts (
  email_hash TEXT PRIMARY KEY,
  verification_level TEXT NOT NULL CHECK (verification_level IN ('email_identity','authorized_contact')),
  verified_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  verified_by TEXT NOT NULL,
  source_case_id TEXT NOT NULL REFERENCES email_cases(id),
  status TEXT NOT NULL CHECK (status IN ('verified','revoked'))
);
CREATE INDEX IF NOT EXISTS idx_email_verified_contacts_expiry ON email_verified_contacts(status,expires_at);