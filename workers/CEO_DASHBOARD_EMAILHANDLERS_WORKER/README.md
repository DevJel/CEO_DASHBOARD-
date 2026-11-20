# CEO_DASHBOARD_EMAILHANDLERS_WORKER — test environment

Dedicated Operava inbound email worker. It must not be attached to the existing root-domain catch-all.

- Worker: `CEO_DASHBOARD_EMAILHANDLERS_WORKER`
- Test recipient: `hello@testing.operavaglobal.com`
- D1: `ceo-dashboard-email-handlers-test`
- R2: `ceo-dashboard-email-handlers-test`
- Queue: `ceo-dashboard-email-delay-test`
- DLQ: `ceo-dashboard-email-delay-test-dlq`
- MCP coordinator: `CEO_MCP` at the existing MCP Worker endpoint.
- SES SMTP: existing Operava Secret Store bindings, unchanged and not copied into source.

## Test rules

1. OTP, 2FA, MFA, password reset and authentication emails bypass department processing. They are forwarded immediately to the separately configured restricted OTP mailbox. Until that mailbox is supplied and configured, the Worker rejects OTP mail without storing or processing its content.
2. Unsubscribe requests are hashed into the marketing suppression table; their content is not retained.
3. Irrelevant marketing and high-confidence spam are rejected and not retained.
4. Business messages are durably recorded in D1; raw MIME is placed in the dedicated test R2 quarantine bucket.
5. Eligible acknowledgements are queued with an independently selected delay between 8 and 18 minutes. The queue message itself carries that delay; the Worker does not use a shared batch send time.
6. Employment verification, applicant status, compliance/legal matters, pricing/quotes/contracts, finance and attachment-bearing messages are held for human review. They are not auto-replied to merely because the delay expires.
7. Department context is retrieved from CEO_MCP before an automatic response. If MCP is unavailable, the response is held/retried rather than sent without coordination.
8. Outbound email uses the existing AWS SES SMTP host, port, region, username and password from Cloudflare Secrets Store. Department-specific verified From addresses are selected by category.

## Sender identities

- Recruitment/application: talents@operavaglobal.com
- Employment verification: hr@operavaglobal.com
- Compliance: compliance@operavaglobal.com
- Partnerships/service-provider offers: partnerships@operavaglobal.com
- Customer service, service enquiries and technical support: cs@operavaglobal.com
- VIP-specific communication: client.vip@operavaglobal.com (reserved; not used by generic auto-acknowledgements)



## Restricted CEO_MCP connection and OTP mailbox

The Worker has been deployed with SES credentials from the Operava Secret Store. CEO_MCP is a separate Cloudflare account, so its Secrets Store secret cannot be bound directly across accounts. The dedicated integration endpoint is deployed in CEO_MCP, but it remains fail-closed until the same newly generated, high-entropy token is added in both stores:

- Cloudflare account **IM THE CEO MCP**, store `5ee7e9a0c61143849ce9e226fdd30393`: secret name `EMAIL_HANDLER_TOKEN` (Workers scope)
- Cloudflare account **Jelvan - Business - Operava**, store `d788b8e2a7124ed4983520b7cf9c8357`: secret name `CEO_MCP_EMAIL_HANDLER_TOKEN` (Workers scope)

Use a password-manager generated random value and enter the same value in both stores. Do not send the value in chat. After that, bind `EMAIL_HANDLER_TOKEN` to the CEO_MCP Worker and `MCP_TOKEN` to this Worker. Until both bindings exist, accepted emails are held in `awaiting_mcp_connection` after their individual delay; they are not sent without departmental coordination.

OTP/2FA/password-reset messages bypass MCP, AI and ordinary case storage. They require the exact restricted forwarding mailbox to be configured as `OTP_FORWARD_TO`. Until configured, OTP messages are rejected without being stored or processed. Do not use the test address for OTP testing yet.

Cloudflare requires lowercase Worker slugs. The deployed slug is `ceo-dashboard-emailhandlers-worker`; the logical service identifier remains `CEO_DASHBOARD_EMAILHANDLERS_WORKER`.

## Test mode

Only the exact address `hello@testing.operavaglobal.com` should route to this Worker. Existing `operavaglobal.com` and `tech.operavaglobal.com` rules must remain unchanged. The existing root catch-all is intentionally not modified.

Before production rollout, complete OTP mailbox configuration, attachment malware scanning, reviewer identity/approval APIs, department-specific permissions, retention policy and delivery/bounce/complaint webhook handling. No automated employment disclosure, legal decision, pricing approval, payment change or contractual commitment is allowed.
