# Email Review Proxy Authentication — Security Gate

## Purpose

The CEO Dashboard Worker proxies authenticated email-review requests to the Operava Email Handler Worker. The Email Handler must not accept a Cloudflare Access assertion by itself because the same assertion is intended for the CEO Dashboard Access application and could be replayed if obtained.

Every `/api/*` review request must therefore present both:

1. A valid Cloudflare Access JWT, checked for signature, issuer, audience, expiry and mapped reviewer role.
2. A private server-to-server credential in the `x-operava-email-proxy-token` header. The Dashboard Worker adds this header from its Secrets Store binding. The browser must never receive this credential.

The Email Handler compares the supplied and stored credentials using SHA-256 digests and a constant-time byte comparison.

## Required Secret Store provisioning

Use the exact same newly generated random value in both account-specific stores. The existing Operava-side secret is write-only, so its value cannot be compared with the CEO account copy. Rotate it rather than assuming parity.

Generate a fresh 256-bit URL-safe value in a trusted local password manager or secure terminal. For example:

```sh
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
```

Do not paste the value into GitHub, source code, tickets, logs, email or ChatGPT.

Create or replace the secret named `EMAIL_REVIEW_PROXY_TOKEN` with that exact same value in:

| Worker | Cloudflare account | Secret Store |
|---|---|---|
| `ceo-dashboard` | IM THE CEO MCP | `5ee7e9a0c61143849ce9e226fdd30393` |
| `ceo-dashboard-emailhandlers-worker` | Jelvan - Business - Operava | `d788b8e2a7124ed4983520b7cf9c8357` |

Set the service scope to Workers. Keep the credential at least 32 characters. Do not reuse `MCP_TOKEN`, `CEO_DASHBOARD_CLIENT_TOKEN`, SMTP credentials or any other secret.

## Deployment gates

Do not deploy this change until all of the following are true:

- Both Secret Store entries exist and have been set to the same newly generated value.
- The Dashboard and Email Handler Wrangler configs bind the local account's secret to `EMAIL_REVIEW_PROXY_TOKEN`.
- The Dashboard Worker is deployed in the IM THE CEO MCP account.
- The Email Handler deployment plan preserves the live D1 case/event/approval data and queue/DLQ state. The current live Worker is D1-backed while the repository source/config is Turso-backed; do not deploy a database cutover as part of this security change.
- A controlled test proves: missing proxy header is rejected; incorrect proxy header is rejected; correct proxy header plus valid Access JWT and authorized reviewer role succeeds.
- A reviewer with no mapped role is rejected, even with a valid Access JWT.
- No test sends an email, approves a case or replays a queue message.

## Current inventory note (2026-11-21)

The Operava Secret Store lists an active `EMAIL_REVIEW_PROXY_TOKEN` by name. The IM THE CEO MCP Secret Store did not list that secret at the last read-only inventory. Because values are write-only, the existing Operava value cannot be read or safely compared. Rotate both entries to one new shared value before deployment.

## Related security controls

- CEO Dashboard POST APIs enforce same-origin requests and a 32 KiB request-body ceiling.
- Reviewer JWT validation checks the Cloudflare Access issuer, audience, RS256 signature, key usage, subject and expiry.
- Email Handler MCP URL validation permits only the approved CEO MCP HTTPS hostname.
- CEO Dashboard API access still requires exact identity matching against the write-only `ADMIN_EMAIL` secret.
- Cloudflare Access currently allows the Operava email domain at the edge; the Worker-level CEO identity and reviewer-role checks remain mandatory. Narrow the edge policy to exact authorized identities after confirming the CEO and reviewer email addresses.
