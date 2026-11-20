ALTER TABLE email_cases ADD COLUMN thread_key TEXT;
ALTER TABLE email_cases ADD COLUMN in_reply_to TEXT;
ALTER TABLE email_cases ADD COLUMN response_delay_minutes INTEGER;
ALTER TABLE email_cases ADD COLUMN sender_display_name TEXT;

CREATE TABLE IF NOT EXISTS email_thread_memory (
  id TEXT PRIMARY KEY,
  sender_hash TEXT NOT NULL,
  thread_key TEXT NOT NULL,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  subject_terms_json TEXT NOT NULL DEFAULT '[]',
  safe_summary TEXT NOT NULL,
  safe_facts_json TEXT NOT NULL DEFAULT '[]',
  interaction_count INTEGER NOT NULL DEFAULT 1,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(sender_hash, thread_key)
);
CREATE INDEX IF NOT EXISTS idx_email_thread_memory_lookup ON email_thread_memory(sender_hash, category, expires_at);
CREATE INDEX IF NOT EXISTS idx_email_thread_memory_expiry ON email_thread_memory(expires_at);

CREATE TABLE IF NOT EXISTS email_contact_profiles (
  sender_hash TEXT PRIMARY KEY,
  display_name TEXT,
  contact_type TEXT NOT NULL DEFAULT 'unknown' CHECK(contact_type IN ('career','services','partnership','client','vendor','unknown')),
  company_name TEXT,
  country_code TEXT,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  consent_status TEXT NOT NULL DEFAULT 'unknown' CHECK(consent_status IN ('unknown','opted_in','opted_out','transactional_only')),
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_contact_profiles_type ON email_contact_profiles(contact_type,last_seen_at);

CREATE TABLE IF NOT EXISTS email_department_personas (
  persona_id TEXT PRIMARY KEY,
  department TEXT NOT NULL,
  role_title TEXT NOT NULL,
  nickname TEXT NOT NULL,
  sender_alias TEXT NOT NULL,
  purpose_scope TEXT NOT NULL,
  is_virtual_persona INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_personas_department ON email_department_personas(department,active);

CREATE TABLE IF NOT EXISTS email_templates (
  template_key TEXT PRIMARY KEY,
  department TEXT NOT NULL,
  category TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  subject_template TEXT NOT NULL,
  body_template TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_templates_category ON email_templates(category,locale,active);

CREATE TABLE IF NOT EXISTS email_campaign_schedules (
  campaign_id TEXT PRIMARY KEY,
  department TEXT NOT NULL,
  campaign_name TEXT NOT NULL,
  region_code TEXT NOT NULL,
  country_code TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  timezone TEXT NOT NULL,
  holiday_key TEXT,
  template_key TEXT NOT NULL REFERENCES email_templates(template_key),
  audience_segment TEXT NOT NULL,
  consent_snapshot_ref TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft','awaiting_approval','approved','scheduled','sending','sent','cancelled','blocked')),
  approval_hash TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_campaign_schedule ON email_campaign_schedules(status,scheduled_at,region_code);

CREATE TABLE IF NOT EXISTS email_generated_documents (
  document_id TEXT PRIMARY KEY,
  reference_number TEXT NOT NULL UNIQUE,
  document_type TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  object_key TEXT NOT NULL,
  verification_token_hash TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL,
  expires_at TEXT,
  created_by TEXT NOT NULL,
  signature_status TEXT NOT NULL DEFAULT 'unsigned' CHECK(signature_status='unsigned'),
  status TEXT NOT NULL DEFAULT 'valid' CHECK(status IN ('valid','revoked','expired'))
);
CREATE INDEX IF NOT EXISTS idx_email_documents_subject ON email_generated_documents(subject_hash,issued_at);

CREATE TABLE IF NOT EXISTS email_followup_tasks (
  task_id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES email_cases(id),
  task_type TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','completed','cancelled','blocked')),
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_email_followup_due ON email_followup_tasks(status,due_at);
