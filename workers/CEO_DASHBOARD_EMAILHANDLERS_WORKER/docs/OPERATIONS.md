# Deployment and operations runbook

## Worker identity and resources

- Logical service: `CEO_DASHBOARD_EMAILHANDLERS_WORKER`
- Cloudflare Worker slug: `ceo-dashboard-emailhandlers-worker`
- Account: Jelvan - Business - Operava
- Test recipient: `hello@testing.operavaglobal.com`
- D1: `ceo-dashboard-email-handlers-test`
- R2: `ceo-dashboard-email-handlers-test`
- Queue: `ceo-dashboard-email-delay-test`
- Dead-letter queue: `ceo-dashboard-email-delay-test-dlq`
- CEO_MCP: separate restricted department-context integration

## Deploy from the repository

```bash
npm install
npx wrangler deploy --dry-run --config workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/wrangler.jsonc
npx wrangler deploy --config workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/wrangler.jsonc
```

Apply migrations in order to the isolated test database. Migration 0001 is the baseline schema, 0002 adds AI/approval/escalation records, 0003 adds time-limited verified-contact reuse, and 0004 adds append-only employment-verification evidence. The live test D1 has received migrations 0002, 0003 and 0004.

## Required bindings

| Binding | Type | Current state |
|---|---|---|
| EMAIL_DB | D1 | Bound |
| EMAIL_RAW | R2 | Bound |
| EMAIL_QUEUE | Queue producer | Bound |
| AI | Workers AI | Bound |
| SES_SMTP_HOST / PORT / REGION / USERNAME / PASSWORD | Secrets Store | Bound to existing Operava values |
| MCP_TOKEN | Secrets Store | Not yet populated/bound; restricted cross-account token required |
| EMAIL_REVIEWER_MAP | Secrets Store | Bound, currently empty/fail-closed |
| EMAIL_HASH_PEPPER | Secrets Store | Not configured; HMAC pseudonyms fall back to unkeyed SHA-256 in test only |
| OTP_FORWARD_TO | Secrets Store | Destination not yet provided/configured |
| ACCESS_TEAM_DOMAIN / ACCESS_AUD | Worker vars | Must match the approved CEO Dashboard Access app |

## Test steps

1. Confirm `/healthz` reports the logical Worker identity and AI binding state.
2. Confirm `/readyz` reports database, queue, SES binding, AI, MCP, reviewer and OTP configuration without exposing values.
3. Send a harmless message to `hello@testing.operavaglobal.com`.
4. Confirm one case is created and an independent 8–18 minute delay is assigned.
5. Confirm department context is retrieved from CEO_MCP before AI evaluation.
6. Confirm the AI evaluation contains redacted content, a risk summary and a draft, and cannot send or approve.
7. Confirm the case waits for GM approval.
8. Mark GM unavailable and confirm CEO escalation.
9. Approve the exact draft using required department approvals and verify delivery only after the minimum delay.
10. Confirm a duplicate provider Message-ID does not create a second case or send.
11. Test OTP only after the restricted forwarding destination is configured; verify it bypasses D1, R2, AI and MCP.
12. Test unsubscribe and irrelevant marketing messages; confirm only sender hash suppression is retained and message content is discarded.

## Release blockers

Do not enable production aliases until:
- The restricted CEO_MCP token is created in both Cloudflare account Secret Stores and bound to both Workers.
- GM and CEO Access identities are configured in the reviewer role map.
- The CEO Dashboard Access team domain and audience are configured in this Worker.
- The OTP forwarding mailbox is confirmed and tested.
- The CEO Dashboard Email Review proxy, navigation, AI Playground form and review UI are committed in the repository. The CEO Dashboard Cloudflare account is not available in the current deployment connection, so that Worker still requires its own deployment. Access policies must allow the intended GM/CEO reviewers.
- Malware scanning, retention/deletion, bounce/complaint handling and end-to-end delivery tests are completed.

The existing root-domain catch-all must remain unchanged. Only the exact test recipient is routed to this Worker.
