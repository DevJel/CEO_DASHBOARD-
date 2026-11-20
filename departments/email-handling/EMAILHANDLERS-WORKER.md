# CEO_DASHBOARD_EMAILHANDLERS_WORKER

Logical service identifier for Operava's dedicated email intake and handling Worker.

- Deployed Cloudflare slug: `ceo-dashboard-emailhandlers-worker` (Cloudflare requires lowercase names).
- Test mailbox: `hello@testing.operavaglobal.com`.
- Domain: `operavaglobal.com`.
- Turso: `ceo-dashboard-emailhandlers` (Sydney, `aws-ap-southeast-2`).
- R2: `ceo-dashboard-email-handlers-test`.
- Queue: `ceo-dashboard-email-delay-test`; dead-letter queue: `ceo-dashboard-email-delay-test-dlq`.
- MCP coordinator: `CEO_MCP`, with a restricted department-context endpoint.
- Outbound SMTP: existing AWS SES SMTP host, port, region, username and password from the Operava Cloudflare Secrets Store.

Only the exact test mailbox is routed to this Worker. Existing company email routes and the root catch-all are not modified.

For eligible business inquiries, the Worker creates a ticket, sends an immediate branded HTML acknowledgement and queues department/AI evaluation without an intake delay. Substantive replies are not sent earlier than five minutes after receipt and are scheduled for the later of receipt + five minutes or approval + four minutes. GM or Auditor approval satisfies the executive review gate; mandatory sensitive-category controls remain. Security/OTP messages bypass all departments and ordinary storage. Unsubscribes are suppressed using a one-way recipient hash and their message content is discarded. Irrelevant marketing and high-confidence spam are rejected. Employment verification, application status, compliance/legal, pricing/contract, finance and attachment-bearing messages are held for human review. Departmental context is requested from CEO_MCP before a substantive reply; if the restricted MCP credential is missing, messages are held and automatically requeued for evaluation by the five-minute scheduled recovery task rather than sent.

Activation requires a shared high-entropy `EMAIL_HANDLER_TOKEN` secret created in the CEO_MCP Secret Store and the matching `CEO_MCP_EMAIL_HANDLER_TOKEN` secret in the Operava Secret Store, plus the approved restricted OTP forwarding mailbox configured as `OTP_FORWARD_TO`. No secret values are committed to source control or sent in chat.


## Current deployment status

The dedicated Turso database and schema migrations are provisioned. The exact test Email Routing rule and MX records for hello@testing.operavaglobal.com are configured, and the root-domain catch-all remains unchanged. The source now uses the Turso HTTP adapter, but the deployed Worker still has its earlier D1 binding. Deployment is blocked until a valid database-scoped Turso token, restricted CEO_MCP token, approved OTP forwarding mailbox and reviewer/Access configuration are in place. The current CI tests and Wrangler dry-run pass; this does not prove live processing or delivery readiness.
