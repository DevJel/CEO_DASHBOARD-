ALTER TABLE email_cases ADD COLUMN ai_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE email_cases ADD COLUMN ai_risk TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE email_cases ADD COLUMN ai_summary TEXT;
ALTER TABLE email_cases ADD COLUMN ai_next_step TEXT;
ALTER TABLE email_cases ADD COLUMN escalation_reason TEXT;
ALTER TABLE email_cases ADD COLUMN response_content_sha256 TEXT;

CREATE TABLE IF NOT EXISTS email_ai_evaluations (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  model TEXT NOT NULL,
  evaluation_status TEXT NOT NULL CHECK (evaluation_status IN ('completed','unavailable','error')),
  summary TEXT NOT NULL,
  intent TEXT NOT NULL,
  risk TEXT NOT NULL,
  risk_flags_json TEXT NOT NULL,
  missing_verifications_json TEXT NOT NULL,
  suggested_departments_json TEXT NOT NULL,
  recommended_next_step TEXT NOT NULL,
  draft_reply TEXT NOT NULL,
  confidence REAL NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_ai_evaluations_case ON email_ai_evaluations(case_id,created_at);

CREATE TABLE IF NOT EXISTS email_review_escalations (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  from_role TEXT NOT NULL,
  to_role TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','accepted','resolved')),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_review_escalations_status ON email_review_escalations(status,created_at);

CREATE TABLE IF NOT EXISTS email_case_security_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  event_type TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  details_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_security_events_case ON email_case_security_events(case_id,created_at);

CREATE TRIGGER IF NOT EXISTS email_ai_evaluations_no_update BEFORE UPDATE ON email_ai_evaluations
BEGIN SELECT RAISE(ABORT, 'email_ai_evaluations is append-only'); END;
CREATE TRIGGER IF NOT EXISTS email_ai_evaluations_no_delete BEFORE DELETE ON email_ai_evaluations
BEGIN SELECT RAISE(ABORT, 'email_ai_evaluations is append-only'); END;
CREATE TRIGGER IF NOT EXISTS email_review_escalations_no_delete BEFORE DELETE ON email_review_escalations
BEGIN SELECT RAISE(ABORT, 'email_review_escalations is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_ai_evaluations_no_update
BEFORE UPDATE ON email_ai_evaluations
BEGIN SELECT RAISE(ABORT, 'email_ai_evaluations is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_ai_evaluations_no_delete
BEFORE DELETE ON email_ai_evaluations
BEGIN SELECT RAISE(ABORT, 'email_ai_evaluations is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_review_escalations_no_delete
BEFORE DELETE ON email_review_escalations
BEGIN SELECT RAISE(ABORT, 'email_review_escalations is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_case_security_events_no_update
BEFORE UPDATE ON email_case_security_events
BEGIN SELECT RAISE(ABORT, 'email_case_security_events is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_case_security_events_no_delete
BEFORE DELETE ON email_case_security_events
BEGIN SELECT RAISE(ABORT, 'email_case_security_events is append-only'); END;
