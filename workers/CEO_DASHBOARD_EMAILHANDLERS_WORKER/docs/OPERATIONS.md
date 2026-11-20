# Deployment and operations runbook

## Worker and resources

- Logical Worker: CEO_DASHBOARD_EMAILHANDLERS_WORKER
- Cloudflare slug: ceo-dashboard-emailhandlers-worker
- Account: Jelvan - Business - Operava
- Test recipient: hello@testing.operavaglobal.com
- Database: Turso ceo-dashboard-emailhandlers, primary region aws-ap-southeast-2
- R2: ceo-dashboard-email-handlers-test and ceo-dashboard-email-documents-test
- Queue: ceo-dashboard-email-delay-test
- Dead-letter queue: ceo-dashboard-email-delay-test-dlq
- Department context: separate CEO_MCP Worker endpoint

The exact test recipient Email Routing rule points to this Worker. Three MX records exist for testing.operavaglobal.com. The existing root-domain catch-all is unchanged.

## Deploy commands

From repository root:

    npm install --no-audit --no-fund
    npm run typecheck
    npm test
    npx wrangler deploy --dry-run --outdir=dist-email --config workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/wrangler.jsonc
    npx wrangler deploy --config workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/wrangler.jsonc

Do not deploy until all required secrets and Access/reviewer configuration are valid. Placeholder secrets intentionally fail readiness.

## Secrets Store bindings

All values are resolved server-side. Never print or copy values into source, logs, docs, APIs or chat.

| Binding | Secret | Status |
|---|---|---|
| SES_SMTP_HOST / PORT / REGION | Existing Operava SMTP settings | Bound in config |
| SES_SMTP_USERNAME | Existing Operava SMTP username | Bound in config |
| SES_SMTP_PASSWORD | Existing Operava SMTP password | Bound in config |
| TURSO_DATABASE_URL | Dedicated Turso endpoint | Secret created |
| TURSO_AUTH_TOKEN | Database-scoped Turso token | Placeholder; must be replaced |
| EMAIL_HASH_PEPPER | HMAC-SHA256 pepper | Secret created |
| EMAIL_CONTACT_ENCRYPTION_KEY | AES-256-GCM key | Secret created |
| MCP_TOKEN | Restricted CEO_MCP service credential | Placeholder; must be replaced |
| OTP_FORWARD_TO | Restricted OTP mailbox | Placeholder; destination must be supplied |
| EMAIL_REVIEWER_MAP | Verified reviewer email-to-role map | Must be populated |
| ACCESS_TEAM_DOMAIN / ACCESS_AUD | Cloudflare Access issuer and audience | Must be configured |

SES credentials are the same existing Operava SMTP username, server, port, region and password. Department From identities are separate sender addresses; no credentials are duplicated or embedded in code.

## Database migrations

Apply in order to the dedicated Turso database:
1. 0001_initial.sql — core cases, assignments, events and delivery.
2. 0002_ai_gm_ceo_review.sql — AI evaluations, approvals and escalation.
3. 0003_verified_contact_reuse.sql — time-limited verified sender reuse.
4. 0004_employment_verification_evidence.sql — evidence references and outcomes.
5. 0005_turso_memory_personas_campaigns_documents.sql — seven-day memory, personas, templates, campaigns and PDF records.
6. 0006_encrypted_contacts_campaign_recipients.sql — encrypted contacts and campaign recipient ledger.
7. 0007_thread_replies_and_unsubscribe.sql — reply threading and unsubscribe support.
8. 0008_encrypted_case_senders.sql — encrypted sender addresses and masked reviewer display.

The database and migration tables are already present in Turso. CI includes Turso adapter tests.

## Smoke test checklist

1. GET /healthz and verify the logical Worker identity.
2. GET /readyz and require HTTP 200 with databaseProvider=turso.
3. Send a harmless test email to hello@testing.operavaglobal.com.
4. Confirm one idempotent case, a readable ticket number and an immediate branded acknowledgement.
5. Confirm department routing and AI evaluation are queued immediately; verify stalled queued/MCP/AI cases and approved sends are automatically requeued by the five-minute scheduled recovery task when no SMTP attempt has begun.
6. Confirm the substantive reply cannot be scheduled earlier than five minutes after receipt; after approval, verify due time is max(receipt + 5 minutes, approval + 4 minutes).
7. Verify either GM or Auditor approval satisfies the executive review gate, while mandatory HR/Compliance/Finance approvals remain enforced for sensitive case types.
8. Confirm CEO_MCP department context is retrieved before AI.
9. Confirm AI content is redacted and AI has no approval/send authority.
10. Confirm GM or Auditor review, category-required sensitive approvals and CEO escalation.
11. Confirm editing a draft invalidates previous approvals.
12. Confirm SMTP preserves In-Reply-To and References; ambiguous send outcomes go to manual reconciliation.
13. Confirm exact-thread memory, separate related inquiry context and seven-day expiry.
14. Confirm verified sender identity reuse expires no later than 90 days.
15. Test OTP only after the restricted mailbox is configured; verify bypass of Turso, R2, AI, MCP, queue and normal logs.
16. Test unsubscribe and irrelevant marketing; retain suppression only, not message content.
17. Test unsigned PDF reference, download, verification, expiry and revocation.

## Current verified infrastructure

- Dedicated Turso database exists in Sydney and email schema migrations are applied.
- Department persona seed records exist.
- Exact test Email Routing rule is enabled and points to this Worker.
- MX records for testing.operavaglobal.com exist.
- Existing root-domain catch-all is unchanged.
- Latest source CI tests and Wrangler dry-run pass after the route-regex correction.
- The deployed Worker has not yet been updated from its earlier D1 configuration.

## Release blockers

- Replace the placeholder Turso auth token with a database-scoped token.
- Replace the placeholder CEO_MCP token with the restricted email-handler credential.
- Supply and test the restricted OTP destination.
- Populate Access issuer/audience and GM, Auditor, CEO and department reviewer role map. The role directory must explicitly assign the `auditor` role to the authorized auditor identity; no reviewer role is inferred from email address or title.
- Deploy the Turso-backed Worker only after those values are valid.
- Verify the CEO Dashboard proxy, navigation, AI Playground and reviewer UI.
- Complete malware scanning, approved retention/deletion and SES bounce/complaint processing.
- Verify actual SES delivery for all department From aliases.

Never change the root-domain catch-all as part of the test. Only the exact test recipient is routed to this Worker.
