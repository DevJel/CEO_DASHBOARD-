-- Proposed isolated CEO Dashboard email-handling schema.
-- NOT APPLIED: provision a dedicated database/migration after privacy, retention and DPO review.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS email_cases (
  id TEXT PRIMARY KEY,
  external_message_id TEXT NOT NULL UNIQUE,
  department_key TEXT NOT NULL CHECK (department_key IN ('human_resources','customer_experience','finance','business_development','compliance','operations','executive_office')),
  status TEXT NOT NULL CHECK (status IN ('new','triaged','drafting','awaiting_approval','approved','sending','sent','escalated','rejected','closed')),
  priority TEXT NOT NULL CHECK (priority IN ('critical','high','medium','low')),
  received_at TEXT NOT NULL,
  first_response_due_at TEXT NOT NULL,
  first_response_at TEXT,
  owner_subject TEXT,
  policy_version TEXT NOT NULL,
  risk_flags_json TEXT NOT NULL DEFAULT '[]',
  escalation_reasons_json TEXT NOT NULL DEFAULT '[]',
  content_sha256 TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_case_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  event_type TEXT NOT NULL,
  actor_subject TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  case_version INTEGER NOT NULL,
  policy_version TEXT NOT NULL,
  content_sha256 TEXT,
  metadata_redacted_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_case_approvals (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  case_version INTEGER NOT NULL,
  content_sha256 TEXT NOT NULL,
  reviewer_subject TEXT NOT NULL,
  reviewer_scope TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  reason_code TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(case_id, case_version, content_sha256, reviewer_subject, reviewer_scope)
);

CREATE TABLE IF NOT EXISTS employment_verification_requests (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL UNIQUE REFERENCES email_cases(id),
  employee_subject_ref TEXT NOT NULL,
  requester_identity_evidence_ref TEXT NOT NULL,
  purpose_code TEXT NOT NULL,
  consent_evidence_ref TEXT,
  legal_basis_evidence_ref TEXT,
  authenticity_status TEXT NOT NULL CHECK (authenticity_status IN ('verified','uncertain','failed')),
  integrity_status TEXT NOT NULL CHECK (integrity_status IN ('clear','suspicious','failed')),
  requested_fields_json TEXT NOT NULL,
  approved_fields_json TEXT NOT NULL DEFAULT '[]',
  decision TEXT NOT NULL CHECK (decision IN ('pending','approved','rejected','manual_review')),
  policy_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_delivery_attempts (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_message_id TEXT,
  sender_alias TEXT NOT NULL,
  recipient_hash TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('queued','sent','failed','bounced','deferred')),
  attempted_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_email_cases_department_status ON email_cases(department_key, status);
CREATE INDEX IF NOT EXISTS idx_email_cases_sla ON email_cases(status, first_response_due_at);
CREATE INDEX IF NOT EXISTS idx_email_events_case_time ON email_case_events(case_id, created_at);
CREATE INDEX IF NOT EXISTS idx_verification_decision ON employment_verification_requests(decision, created_at);

-- Prevent mutation of the audit event ledger. Retention/deletion must use a separately
-- approved, audited maintenance procedure; normal application roles receive no such privilege.
CREATE TRIGGER IF NOT EXISTS email_case_events_no_update
BEFORE UPDATE ON email_case_events
BEGIN
  SELECT RAISE(ABORT, 'email_case_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS email_case_events_no_delete
BEFORE DELETE ON email_case_events
BEGIN
  SELECT RAISE(ABORT, 'email_case_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS email_case_approvals_no_update
BEFORE UPDATE ON email_case_approvals
BEGIN
  SELECT RAISE(ABORT, 'email_case_approvals is append-only');
END;

CREATE TRIGGER IF NOT EXISTS email_case_approvals_no_delete
BEFORE DELETE ON email_case_approvals
BEGIN
  SELECT RAISE(ABORT, 'email_case_approvals is append-only');
END;
