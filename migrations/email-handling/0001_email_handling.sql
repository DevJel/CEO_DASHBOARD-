PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS email_cases (
  id TEXT PRIMARY KEY,
  provider_message_id TEXT NOT NULL UNIQUE,
  sender TEXT NOT NULL,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL,
  category TEXT NOT NULL,
  departments_json TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('critical','high','medium','low')),
  disposition TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  raw_object_key TEXT,
  response_due_at TEXT,
  response_draft TEXT,
  response_subject TEXT,
  sender_hash TEXT NOT NULL,
  requires_human_review INTEGER NOT NULL DEFAULT 0,
  human_approval_status TEXT NOT NULL DEFAULT 'not_required',
  last_error_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_cases_due ON email_cases(status, response_due_at);
CREATE INDEX IF NOT EXISTS idx_email_cases_sender_hash ON email_cases(sender_hash, received_at);
CREATE INDEX IF NOT EXISTS idx_email_cases_category ON email_cases(category, received_at);

CREATE TABLE IF NOT EXISTS email_case_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  actor_id TEXT,
  event_at TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_email_case_events_case ON email_case_events(case_id, event_at);

CREATE TABLE IF NOT EXISTS email_case_assignments (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id) ON DELETE CASCADE,
  department TEXT NOT NULL,
  assignment_status TEXT NOT NULL DEFAULT 'pending',
  assigned_at TEXT NOT NULL,
  completed_at TEXT,
  handoff_summary TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_assignments_department ON email_case_assignments(department, assignment_status);

CREATE TABLE IF NOT EXISTS email_approvals (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id) ON DELETE CASCADE,
  approval_type TEXT NOT NULL,
  approver_email TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected','needs_changes')),
  content_sha256 TEXT NOT NULL,
  decision_at TEXT NOT NULL,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_approvals_case ON email_approvals(case_id, approval_type, decision_at);

CREATE TABLE IF NOT EXISTS email_suppressions (
  recipient_hash TEXT PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('marketing','all_non_transactional')),
  reason TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);

CREATE TABLE IF NOT EXISTS email_delivery_attempts (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  attempted_at TEXT NOT NULL,
  provider_message_id TEXT,
  error_code TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_delivery_case ON email_delivery_attempts(case_id, attempted_at);

CREATE TABLE IF NOT EXISTS email_ingress_receipts (
  provider_message_id TEXT PRIMARY KEY,
  received_at TEXT NOT NULL,
  status TEXT NOT NULL,
  case_id TEXT,
  content_deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS email_dead_letters (
  id TEXT PRIMARY KEY,
  provider_message_id TEXT NOT NULL,
  failure_stage TEXT NOT NULL,
  error_code TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  first_failed_at TEXT NOT NULL,
  last_failed_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_dead_letters_open ON email_dead_letters(resolved_at, last_failed_at);

CREATE TRIGGER IF NOT EXISTS email_case_events_no_update
BEFORE UPDATE ON email_case_events
BEGIN SELECT RAISE(ABORT, 'email_case_events is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_case_events_no_delete
BEFORE DELETE ON email_case_events
BEGIN SELECT RAISE(ABORT, 'email_case_events is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_approvals_no_update
BEFORE UPDATE ON email_approvals
BEGIN SELECT RAISE(ABORT, 'email_approvals is append-only'); END;

CREATE TRIGGER IF NOT EXISTS email_approvals_no_delete
BEFORE DELETE ON email_approvals
BEGIN SELECT RAISE(ABORT, 'email_approvals is append-only'); END;
