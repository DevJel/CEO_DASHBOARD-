# CEO_DASHBOARD_EMAILHANDLERS_WORKER

Logical service identifier for Operava's dedicated email intake and handling Worker.

- Deployed Cloudflare slug: `ceo-dashboard-emailhandlers-worker` (Cloudflare requires lowercase names).
- Test mailbox: `hello@testing.operavaglobal.com`.
- Domain: `operavaglobal.com`.
- D1: `ceo-dashboard-email-handlers-test`.
- R2: `ceo-dashboard-email-handlers-test`.
- Queue: `ceo-dashboard-email-delay-test`; dead-letter queue: `ceo-dashboard-email-delay-test-dlq`.
- MCP coordinator: `CEO_MCP`, with a restricted department-context endpoint.
- Outbound SMTP: existing AWS SES SMTP host, port, region, username and password from the Operava Cloudflare Secrets Store.

Only the exact test mailbox is routed to this Worker. Existing company email routes and the root catch-all are not modified.

Eligible replies receive a per-message random delay of 8–18 minutes. Security/OTP messages bypass all departments and ordinary storage. Unsubscribes are suppressed using a one-way recipient hash and their message content is discarded. Irrelevant marketing and high-confidence spam are rejected. Employment verification, application status, compliance/legal, pricing/contract, finance and attachment-bearing messages are held for human review. Departmental context is requested from CEO_MCP before any automatic response; if the restricted MCP credential is missing, messages are held rather than sent.

Activation requires a shared high-entropy `EMAIL_HANDLER_TOKEN` secret created in the CEO_MCP Secret Store and the matching `CEO_MCP_EMAIL_HANDLER_TOKEN` secret in the Operava Secret Store, plus the approved restricted OTP forwarding mailbox configured as `OTP_FORWARD_TO`. No secret values are committed to source control or sent in chat.
