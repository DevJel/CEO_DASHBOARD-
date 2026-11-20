# Security, Privacy and Governance Controls

## Trust boundaries

- This module runs inside the CEO Dashboard codebase but has no MCP client, MCP token or MCP database dependency.
- Existing Cloudflare Access authentication protects the dashboard API. It is not a substitute for department-specific authorization.
- No employee record, consent form, identity document, email body or attachment is stored by the current policy-only endpoints.
- Do not place raw message bodies, attachments, personal data, consent forms, access tokens or secrets in logs, analytics or error messages.

## Required controls before case operations are enabled

1. Dedicated isolated database and migrations; no shared MCP tables or credentials.
2. Department-scoped access control and least-privilege roles.
3. Separate HR and Compliance reviewer scopes and conflict-of-interest checks.
4. Version-bound approvals over exact case version and content hash.
5. Transactional audit events and idempotent outbound delivery.
6. Encryption in transit and at rest, key rotation and secret-store-managed provider credentials.
7. Attachment quarantine, malware scanning, file-type validation and size limits.
8. Consent/legal-basis evidence validation and withdrawal/expiry handling.
9. Data retention, deletion, legal hold and data-subject request procedures approved by Compliance.
10. Rate limiting, abuse detection, CSRF/origin controls for state-changing browser requests.
11. Human review for AI classification, document authenticity indicators and high-risk drafts.
12. Negative tests for unauthorized departments, stale approvals, changed content, replay, duplicate sends and policy bypass.

## AI and document review

AI can flag anomalies and explain uncertainty. It cannot establish authenticity, consent, legal basis or fraud by itself. Preserve source evidence; record model/tool version and reviewer conclusion; route ambiguous cases to manual review. Do not use AI-only signals as the sole reason for adverse action.

## Audit

Audit events should be append-only, time-stamped and attributable to authenticated actors. Record policy version, case version, content hash, action, reviewer scope, outcome and redacted reason code. Avoid duplicating message content or personal data in audit metadata. Restrict audit access and define retention.

## Incident response

Suspected misdelivery, unauthorized disclosure, account compromise, mailbox compromise or evidence tampering must be escalated immediately to Compliance and the designated security owner. Contain access, preserve logs/evidence, assess notification duties and document remediation under the applicable incident-response policy.
