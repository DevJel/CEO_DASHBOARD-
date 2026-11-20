# Security and privacy controls

## Data minimization

- OTP, 2FA, MFA, password-reset and authentication-code messages are forwarded immediately to the restricted OTP mailbox before D1, R2, AI, MCP, queue or ordinary audit processing. If the mailbox is not configured, the Worker rejects the message and stores no content.
- Unsubscribe requests store only a one-way sender hash and the suppression event. Message content is rejected and discarded.
- Irrelevant marketing and high-confidence spam are rejected without content retention.
- Attachment bytes are not stored or sent to AI until a malware scanning path is enabled. Only message text and attachment-presence metadata are retained for manual triage.
- AI receives a bounded text excerpt with email addresses, phone numbers, OTP-like numeric codes and payment-number patterns redacted.
- Logs and audit events contain case IDs, workflow state, risk labels and decision metadata, never raw message content or secrets.

## Identity and permissions

- Cloudflare Access JWT signature, issuer, audience, expiry and identity are verified server-side.
- Role mapping is stored in Cloudflare Secrets Store and is fail-closed when empty or missing.
- GM/CEO access is distinct from department access. Department reviewers can only see cases assigned to their department.
- Email sender identity reuse is hash-based and expires after a maximum of 90 days.
- Reused email identity does not equal employee consent or legal authority.
- Employment verification evidence records contain only an evidence reference, verification outcome, reviewer and timestamp. No employee consent document or identity document is copied into the evidence record.
- Reviewer roles are never accepted from request JSON or browser state.

## Approval integrity

- AI is advisory only and has no tools.
- Every business reply requires GM approval or CEO approval after escalation.
- Category-specific HR, Compliance, Finance, Sales or Support approvals remain mandatory where applicable.
- Approvals are immutable and tied to the response content hash.
- Editing the draft invalidates prior approvals.
- SES send checks the current draft hash and final approval state before delivery.
- Delivery is idempotent by case ID.

## Secret handling

The Worker uses the existing Operava AWS SES SMTP host, port, region, username and password through Cloudflare Secrets Store bindings. Values are not written to GitHub, logs, API responses, UI, Mermaid diagrams or customer messages.

The restricted CEO_MCP token and OTP forwarding destination are separate secrets. They are not shared across Cloudflare accounts automatically. Do not copy secret values into source files, Wrangler vars or chat.

## Retention and operational safety

- Keep raw text and case records only for the approved business retention period; add scheduled deletion and legal-hold support before production.
- Maintain append-only approval and event evidence.
- Use R2 quarantine with attachment bytes excluded pending malware scanning.
- Failed ingestion is recorded in a dead-letter table and rejected safely.
- MCP, AI, reviewer identity or SMTP failures hold cases; they never cause an unreviewed send.
- A 30-minute GM review timeout escalates to CEO review. Critical risk can be escalated sooner.
