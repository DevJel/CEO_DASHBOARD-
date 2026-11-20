CREATE TABLE IF NOT EXISTS email_verification_evidence (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  evidence_type TEXT NOT NULL CHECK (evidence_type IN ('requester_authority','purpose','employee_consent','legal_basis','document_authenticity','document_integrity')),
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified','not_applicable','rejected')),
  evidence_reference TEXT NOT NULL,
  verified_by TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  expires_at TEXT,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_verification_evidence_case ON email_verification_evidence(case_id,evidence_type,verified_at);
CREATE TRIGGER IF NOT EXISTS email_verification_evidence_no_update
BEFORE UPDATE ON email_verification_evidence
BEGIN SELECT RAISE(ABORT, 'email_verification_evidence is append-only'); END;
CREATE TRIGGER IF NOT EXISTS email_verification_evidence_no_delete
BEFORE DELETE ON email_verification_evidence
BEGIN SELECT RAISE(ABORT, 'email_verification_evidence is append-only'); END;