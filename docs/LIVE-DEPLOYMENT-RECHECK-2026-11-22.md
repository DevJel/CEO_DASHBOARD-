# Live Production Readiness Recheck — 2026-11-22

This is a read-only runtime and configuration recheck, with one explicitly recorded binding correction. Secret values were never read or printed. No Dashboard or Email Handler deployment, database migration, email send, queue replay, purge, or deletion was performed.

## Verified service state

| Component | Live result | Assessment |
|---|---|---|
| MCP Core /healthz | HTTP 200 | Worker is alive |
| MCP Core /readyz | HTTP 503 | Turso database check still fails; not production-ready |
| MCP Bridge | Present in IM THE CEO MCP account and service-bound to Core | Present; depends on Core readiness |
| CEO Dashboard Worker | Absent from IM THE CEO MCP account; public / and /healthz return 404 | Not deployed |
| CEO Dashboard Access app | Present for ceo-dashboard.imtheceomcp.workers.dev | Current policy still allows all @operavaglobal.com; require is empty |
| Operava Email Handler /healthz | HTTP 200; mode=test | Worker alive in test mode |
| Operava Email Handler /readyz | HTTP 200 JSON: database, queue, SMTP, MCP and AI configured; reviewer auth false; OTP forwarding false; mode=test | Not production-ready |

## Change completed during this recheck

The live MCP Core Worker binding EMAIL_HANDLER_TOKEN previously pointed to the target Secret Store entry named MCP_TOKEN. The MCP source configuration expects the dedicated entry named EMAIL_HANDLER_TOKEN.

The binding metadata has now been corrected in the IM THE CEO MCP account. The Dashboard account's Secret Store inventory was also checked: `EMAIL_REVIEW_PROXY_TOKEN` is **not present** in that store, even though the Dashboard `wrangler.jsonc` declares it. The Operava-side secret exists. The Dashboard-side secret must be provisioned before deployment; no secret value was generated or written during this recheck.

The binding metadata correction:

- Worker: im-the-ceo-mcp
- Binding: EMAIL_HANDLER_TOKEN
- Store: 5ee7e9a0c61143849ce9e226fdd30393
- Secret name: EMAIL_HANDLER_TOKEN

A follow-up API read confirms both Worker settings and the active deployment version 11 resource now point to the dedicated secret. This fixes configuration drift only. It does not prove that the value equals the Operava Email Handler's MCP_TOKEN; secret values are write-only. A controlled positive/negative authenticated MCP test remains required.

## Email Handler environment and data integrity

The live Email Handler /readyz endpoint returned HTTP 200 while its JSON still reported reviewerAuthConfigured=false, otpForwardingConfigured=false and mode=test. Treat this as a false-positive readiness response from the older deployed runtime, not as production readiness. The current repository source has a stricter readiness predicate that includes reviewer authorization, OTP forwarding, hash pepper, contact encryption and operations alert configuration; deploying that source remains blocked by the D1-to-Turso data migration.

The live Email Handler Worker remains configured against test resources:

- D1 binding: EMAIL_DB → database 37ec55b4-b9c1-4f37-9faa-e840100394f7
- Queue: ceo-dashboard-email-delay-test
- Dead-letter queue: ceo-dashboard-email-delay-test-dlq
- R2 raw bucket: ceo-dashboard-email-handlers-test
- Runtime mode: test

Current D1 data counts:

| Table | Rows |
|---|---:|
| email_cases | 2 |
| email_case_events | 5 |
| email_case_assignments | 4 |
| email_approvals | 0 |
| email_delivery_attempts | 0 |
| email_ingress_receipts | 2 |
| email_verification_evidence | 0 |
| email_verified_contacts | 0 |
| email_review_escalations | 0 |
| email_suppressions | 0 |
| email_case_security_events | 0 |

The intended Turso database ceo-dashboard-emailhandlers exists in aws-ap-southeast-2, and its schema tables are present, but the operational case, event, assignment, approval, delivery, ingress and contact tables queried during this check contain zero rows. Therefore, deploying the Turso-backed source without an approved migration/reconciliation would strand the two live D1 cases and their five events/four assignments.

Queue metrics at this check:

- Main queue backlog: 0.
- DLQ backlog: 3 messages (204 bytes).

The DLQ messages were not replayed, purged or deleted.

## Remaining production blockers

1. MCP database: /readyz must return HTTP 200. Verify the TURSO_DATABASE_URL and TURSO_DATABASE_TOKEN bindings against the approved ceo-dashboard database and replace any placeholder/invalid token using a database-scoped credential. Never put the token in GitHub or chat.
2. Dashboard Access: narrow the Access policy from the full Operava email domain to the exact CEO identity and require the intended strong authentication/MFA method. The exact CEO email must be confirmed; do not guess from unrelated sender addresses.
3. Dashboard deployment: deploy ceo-dashboard only after Access, MCP readiness, Dashboard secrets and the private cross-account Email Review proxy credential are verified. The Dashboard is not currently deployed, so there is no genuine live screenshot.
4. Cross-account proxy credential: the two account-specific EMAIL_REVIEW_PROXY_TOKEN entries must be provisioned with one newly generated high-entropy value and verified through positive and negative proxy tests. Do not reuse an MCP or SMTP credential.
5. Email Handler service identity: align the Operava MCP_TOKEN value with the corrected target EMAIL_HANDLER_TOKEN value, then test accepted and rejected identities. Secret metadata alone cannot prove value parity.
6. Reviewer authorization: configure and validate the reviewer map, verified Access identities and allowed roles. Current readiness reports reviewerAuthConfigured:false.
7. OTP forwarding: configure a valid restricted forwarding destination and test OTP/security-message bypass. Current readiness reports otpForwardingConfigured:false; do not send OTP content into normal case storage or AI processing.
8. D1 → Turso migration: produce and approve a record-level migration/reconciliation plan for the two cases, five events, four assignments, object references, audit history and queue state. Validate row counts and hashes before any cutover. Do not drop or overwrite D1.
9. DLQ: inspect and classify all three DLQ messages individually; do not blind-replay.
10. Production resources: provision and verify production-specific database, queue/DLQ, R2, KV, Secrets Store bindings and Worker mode. The deployed Email Handler is still using -test resources.
11. Email safety and delivery: complete attachment malware scanning, retention/deletion policy, SES bounce/complaint handling, sender-domain verification, controlled SMTP receipt tests and ambiguous-delivery reconciliation.
12. End-to-end acceptance: test inbound email → OTP bypass / filtering → idempotent case → department MCP context → redacted AI evaluation → reviewer and category approvals → timing gate → SES delivery, with negative tests and audit evidence.

## Repository checks

Repository security and regression changes committed to main during this recheck:

- The Dashboard request-size test now matches the actual cloned-body byte-length guard.
- MCP URL rejection fixtures now use the approved hostname while testing invalid protocol, credentials, path, query and fragment components.
- Dashboard Access JWT validation now bounds token size, requires typed expiry/subject/email claims, rejects explicitly unverified email claims, and fetches JWKS with a five-second timeout and redirects disabled.
- JWKS parsing now fails closed and only accepts signing keys marked for signatures/RS256 when those metadata fields are present.
- OPTIONS Allow metadata now includes POST, matching the implemented state-changing API methods.
- Regression tests cover the JWT/JWKS and Allow-header controls.

The GitHub Actions result for the latest main commits has not yet been independently confirmed by the available workflow-run lookup. Do not mark CI green until GitHub reports a completed successful run.

## Change boundary

This recheck corrected the MCP Core secret-binding metadata, hardened Dashboard Access JWT/JWKS handling, corrected test fixtures and updated regression tests. It did not deploy the Dashboard or Email Handler, read any secret values, modify Access policies, rotate credentials, alter D1/Turso data, send email, or replay queue messages.
