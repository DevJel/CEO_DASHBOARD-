# Implementation and Release Status

## Implemented in this repository

- Versioned policy baseline and official department alias registry.
- SLA constants and deterministic escalation evaluation.
- Deterministic employment-verification control evaluation.
- Explicit standard-verification field allowlist and prohibited-field registry.
- CEO Access-protected, read-only policy endpoint.
- CEO Access-protected policy-evaluation endpoint (decision aid only).
- No MCP dependency and no email provider/database side effects.

## Not yet implemented or activated

- Inbound mailbox/Gmail ingestion and webhook verification.
- SES/Gmail outbound sending and bounce/complaint processing.
- Durable email case database and migration deployment.
- Queue, retry, dead-letter and scheduled SLA escalation worker.
- Attachment quarantine, malware scanning and document-forensics integration.
- Consent repository and employee identity/HRIS lookup.
- Persisted HR/Compliance reviewer identities and approval records.
- Department-level authorization and delegated mailbox permissions.
- Operational dashboard UI for inbox, case lifecycle and audit review.
- Retention/deletion automation and legal-hold support.

## Release gate

Do not describe the email handling operation as production-ready until the pending controls are implemented, tested and configured. The policy endpoints do not accept inbound email, send email, verify actual employees, validate consent documents or create binding approvals.
