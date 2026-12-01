# CEO Email Review Proxy Authentication — Security Gate

## Purpose

The CEO Dashboard Worker proxies email-review requests only to the independent IM THE CEO Email Handler Worker:

- Dashboard Worker: ceo-dashboard (IM THE CEO MCP Cloudflare account)
- Email Handler Worker: im-the-ceo-email-handler (same Cloudflare account)
- Email Handler source: DevJel/IM_THE_CEO_MCP/email-handler/

The CEO Email Handler is not the Operava Email Handler. Do not configure or reuse the Operava Cloudflare account, Operava Secret Store, Operava queues, Operava R2, Operava D1, Operava SMTP credentials or Operava GitHub source as dependencies.

Every Dashboard-to-Handler review request must present both:
1. A valid Cloudflare Access JWT, independently verified by the Handler for signature, issuer, audience, expiry and CEO identity.
2. The private server-to-server credential in the x-ceo-email-proxy-token header. The Dashboard Worker adds it from its Secrets Store binding. The browser must never receive this credential.

The Handler compares the supplied and stored credentials using a constant-time comparison. The Handler currently authorizes CEO identity for read-only review endpoints. GM, Auditor, WQC and department reviewer actions remain fail-closed until a dedicated reviewer map and exact identities are configured.

## Secret Store

The CEO account's default_secrets_store is the only store used for this proxy credential.

| Worker | Cloudflare account | Secret Store |
|---|---|---|
| ceo-dashboard | IM THE CEO MCP | 5ee7e9a0c61143849ce9e226fdd30393 |
| im-the-ceo-email-handler | IM THE CEO MCP | 5ee7e9a0c61143849ce9e226fdd30393 |

The CEO account already has an active EMAIL_REVIEW_PROXY_TOKEN secret. Both Workers bind to that same account-scoped secret. Its value is write-only and is never displayed or committed.

Do not copy the token into the Operava account. Do not reuse MCP_TOKEN, CEO_DASHBOARD_CLIENT_TOKEN, SMTP credentials or other secrets.

## Deployment and acceptance gates

- Dashboard and Handler are deployed in the IM THE CEO MCP account.
- Dashboard sends x-ceo-email-proxy-token and the Cloudflare Access assertion.
- Handler verifies the Access assertion and exact CEO identity.
- Missing or incorrect proxy token is rejected.
- Missing, invalid, expired, wrong-issuer or wrong-audience Access JWT is rejected.
- GM, Auditor, WQC and department actions remain blocked until role mapping is configured.
- No email is sent and no approval is recorded by the read-only endpoints.
- Handler /readyz must return HTTP 200 before the queue consumer is attached.
- The independent CEO Turso token, ingress token, sender-hash pepper and contact-encryption key must be configured before production intake.
- No Operava handler, mailbox, domain, queue, database, secret or GitHub source is part of this acceptance path.

## Current status (2026-12-01)

The CEO Email Handler Worker is deployed and its dedicated queue, DLQ, R2 buckets and KV namespace are provisioned in the IM THE CEO MCP account. The Dashboard source now targets this Worker and uses the CEO-specific proxy header.

The Handler is not production-ready: its /readyz gate remains blocked until the dedicated database and cryptographic/ingress secrets are installed. The queue consumer is intentionally not attached. The CEO account has no DNS zone, so an independent inbound provider webhook or CEO-owned domain must be configured. The Dashboard Worker itself is not yet deployed, and end-to-end proxy tests have not run.

## Related security controls

- Dashboard POST APIs enforce same-origin requests and bounded request bodies.
- Dashboard verifies Cloudflare Access JWTs and exact CEO identity.
- Handler independently verifies Access JWT signature, issuer, audience, expiry and exact CEO identity.
- MCP endpoint validation is pinned to the approved HTTPS hostname and /mcp path.
- Credentials are retrieved server-side from the CEO account Secrets Store and never exposed to browser JavaScript.
- Consequential email actions require role-specific review and explicit human approval; they are not enabled by the read-only Handler API.
