# CEO_DASHBOARD_EMAILHANDLERS_WORKER

Dedicated Operava email intake, routing, AI evaluation, departmental coordination, human approvals and AWS SES delivery service.

- Logical Worker: CEO_DASHBOARD_EMAILHANDLERS_WORKER
- Cloudflare slug: ceo-dashboard-emailhandlers-worker
- Test recipient: hello@testing.operavaglobal.com
- Dedicated database: Turso ceo-dashboard-emailhandlers, primary region aws-ap-southeast-2
- R2: text quarantine and generated PDF documents
- Queue: immediate AI/reviewer evaluation; approved substantive replies scheduled no earlier than five minutes after receipt and at least four minutes after approval
- AI: Workers AI evaluation only; it cannot approve or send
- Department coordination: authenticated CEO_MCP context endpoint; no CEO private memory
- GM or Auditor may satisfy the executive review gate; unresolved/unavailable GM review escalates to CEO Dashboard
- Outbound: existing Operava AWS SES SMTP credentials from Cloudflare Secrets Store

## Department personas

These are virtual service personas, not claims that an AI is a human employee or legal signatory.

| Department / use | Persona | From |
|---|---|---|
| HR coordination | Nicka — Human Resource Specialist | hr@operavaglobal.com |
| Employment verification only | Andy — Document Controller | hr@operavaglobal.com |
| Compliance | Marlon — Compliance Officer | compliance@operavaglobal.com |
| VIP client support | Andy — Client Executive Support | client.vip@operavaglobal.com |
| Recruitment / application status | Joan — Recruitment Assistant | talents@operavaglobal.com |
| Finance | Rian — Finance Specialist | finance@operavaglobal.com |
| Customer service | Lyn — Customer Service Representative | cs@operavaglobal.com |
| Partnerships / service introductions | Kai — Partnerships Coordinator | partnerships@operavaglobal.com |
| Technical support | Theo — Technical Support Specialist | cs@operavaglobal.com |
| Marketing coordination | Mira — Marketing Coordinator | partnerships@operavaglobal.com |

## Process

1. OTP, MFA, password-reset and authentication messages are forwarded before Turso, R2, AI, MCP, queues or normal audit processing. If the restricted destination is not configured, the message is rejected without storage.
2. Unsubscribe requests create sender-hash suppression only; message content is rejected and not retained.
3. Irrelevant marketing and high-confidence spam are rejected without content retention.
4. Business email is classified, assigned to every relevant department and recorded as an idempotent case.
5. Unscanned attachment bytes are not stored or sent to AI.
6. Each accepted case receives a ticket number and an immediate branded HTML acknowledgement using the mandatory Operava email shell. The acknowledgement names the routed specialist team and does not wait for AI or reviewer approval.
7. Department routing and AI evaluation are queued immediately after the intake record is committed. The five-minute scheduled recovery task requeues stalled evaluation cases and approved sends if queue submission or MCP/AI processing fails. Delivery attempts with an ambiguous SMTP outcome are held for reconciliation, never blindly resent. AI remains evaluation/draft-only and cannot approve or send.
8. A substantive reply is never sent earlier than five minutes after the original receipt. After approval, it is scheduled for the later of (a) five minutes after receipt or (b) four minutes after approval. For example, approval two minutes after receipt schedules sending at minute six.
9. GM or Auditor approval satisfies the executive review gate. Existing mandatory HR/Compliance/Finance checks remain in force for sensitive categories; CEO escalation remains available when GM is unavailable.
7. The Worker retrieves limited operating context from CEO_MCP. If MCP is unavailable, the case is held.
8. AI receives redacted content and safe seven-day sender/thread context. It produces a summary, risk, missing checks, recommendation and draft only.
10. GM or Auditor approval is bound to the exact draft hash. Mandatory category-specific approvals remain required where privacy, compliance, applicant or financial controls demand them. If GM cannot handle the case or the SLA expires, it escalates to CEO.
11. SES delivery occurs only after the reviewer gate, any mandatory category-specific approvals and the persisted timing gate. Queue retries recheck the due time before sending. Reply headers preserve the email thread.
12. A redacted summary expires after seven days. Exact-thread context is preferred; a related older enquiry remains separate context and is never merged into the current case.

## Privacy

Turso stores case state, approvals, assignments, events, suppression, safe memory, encrypted contact profiles, campaign metadata and PDF verification records. Sender matching uses a keyed HMAC; contact email addresses use AES-256-GCM encryption. Verified sender identity can be reused for up to 90 days after a reviewer records verification. That does not replace consent, legal authority, document checks or HR/Compliance approvals.

Employment verification is restricted to employee name, employment start date and employment status after required evidence and approvals. Salary, compensation, benefits, banking, home address, personal contacts, performance, discipline, medical and investigation details are prohibited.

Generated documents are PDF only, unsigned, reference-numbered and independently verifiable through a tokenized verification URL.

## Repository layout

- config/department-personas.json — virtual service personas
- src/index.js — intake, queue, review API and SES delivery
- src/ai-review.js — redacted AI evaluation, draft only
- src/reviewer-auth.js — Access JWT and role validation
- src/turso-db.js — parameterized Turso HTTP adapter
- migrations/0008_encrypted_case_senders.sql — encrypts case sender addresses; reviewer views show a masked address
- src/pdf-document.js — unsigned verifiable PDF generation
- migrations/0001–0007 — database schema history
- templates/ — department email templates
- docs/ — API, process, security and operations guides


## Mandatory outbound email branding and SMTP test

All outbound Worker messages rendered by `smtpSend()` use the mandatory OPERAVA HTML shell maintained at `Email Template Mandatory for Branding/General/operava-general.html`. The Worker renderer mirrors that approved HTML structure and applies department-specific header, persona, sender contact, case reference, date, and message content. Department variants are maintained under `Email Template Mandatory for Branding/Departments/`; the shared header, palette, content panel and footer must remain aligned.

The renderer escapes all plain-text body content and all dynamic text values before inserting them into HTML. Campaign and approved case messages use the same SMTP renderer. The SMTP envelope sender remains the department address selected by the Worker; a visible template signature is not proof of SES identity verification.

A GM/CEO-only SMTP diagnostic endpoint is available after deployment:

- `POST /api/smtp-test`
- JSON body: `{"to":"recipient@example.com"}`
- Sends one clearly labeled test email from `cs@operavaglobal.com` using the mandatory branded template.
- Success returns `provider: "aws-ses-smtp"`, `status: "smtp_accepted"`, and the SES SMTP Message-ID.
- Failure returns a generic diagnostic response; detailed credential values are never returned or logged.

Use a mailbox you control. SES sandbox accounts can deliver only to verified recipients. This endpoint is a controlled diagnostic and is not a bulk-send route.

## Current release state

The dedicated Turso database and migrations exist. The exact Email Routing rule and MX records for hello@testing.operavaglobal.com are configured to this Worker; the existing root-domain catch-all was not changed.

The currently deployed Worker still has its earlier D1 binding. The Turso-backed source is not yet deployed. Deployment is blocked until the Turso auth token, restricted CEO_MCP token, OTP destination and reviewer/Access configuration are valid. Placeholder secrets intentionally fail readiness. Do not treat the current deployed Worker as Turso-backed or production-ready until /readyz returns HTTP 200 and the deployed binding inventory confirms Turso, R2, Queue, AI, SES and required Secrets Store bindings.

Additional release gates: malware scanning before attachment access; approved retention/deletion; SES bounce/complaint handling; actual SMTP tests for each From alias; CEO Dashboard UI/proxy integration; and end-to-end test cases.
