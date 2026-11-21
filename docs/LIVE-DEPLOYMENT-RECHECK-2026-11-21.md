# Live Deployment Recheck — 2026-11-21

Read-only Cloudflare API inventory and source/config comparison. No Worker, database, queue, secret, Access policy, route or message was changed. Secret values were never read.

## Canonical account placement

- IM THE CEO MCP account: c4fb0f1a45448747477cfc2749ab22ab.
- Operava business account: d33b1b4666f334f763903c86728a3e74.
- MCP Core and Bridge are deployed in the IM THE CEO MCP account.
- CEO Dashboard source is in this repository and its intended Worker account is IM THE CEO MCP; no ceo-dashboard Worker was present in the target account's Worker script inventory.
- Email Routing and ceo-dashboard-emailhandlers-worker remain in the Operava account because the operavaglobal.com receiving zone and route are owned there. Moving this Worker requires a deliberate mail-routing migration; it must not be moved as an ordinary code deployment.

## MCP Core and Bridge

- Both Worker scripts exist in the target account.
- Bridge has a service binding named MCP to im-the-ceo-mcp.
- Bridge workers.dev subdomain is enabled (changed from the prior 2026-11-20 snapshot).
- Core Worker bindings include Turso URL/token, CEO Dashboard client token, GM/WQC reviewer tokens, MCP URL/token, and an EMAIL_HANDLER_TOKEN role binding.
- The live EMAIL_HANDLER_TOKEN binding currently points to the target-store secret named MCP_TOKEN.
- MCP's /v1/email/department-context endpoint returns static allowlisted department policy and does not query Turso. Therefore the MCP /readyz database failure blocks full MCP/dashboard readiness, but does not by itself prove the email department-context route is unavailable.
- The existing Email Handler case event explicitly records restricted_CEO_MCP_connection_unavailable. The most direct unverified cause is the email-handler token path: the Email Handler presents its Operava MCP_TOKEN while the deployed MCP actor binding currently resolves target MCP_TOKEN instead of the dedicated target EMAIL_HANDLER_TOKEN. If the secret values differ, the MCP actor rejects the request; secret values are write-only, so this must be verified with a controlled authenticated smoke test after the binding and token are aligned.
- The source wrangler.jsonc expects the dedicated target-store secret named EMAIL_HANDLER_TOKEN. The target store contains an active secret with that name. This is a concrete live/source binding drift. The source config test added in the companion PR prevents the alias from being mapped back to the broader MCP_TOKEN.
- Secret values are write-only. The target EMAIL_HANDLER_TOKEN value and Operava MCP_TOKEN value must be deliberately provisioned to the same high-entropy restricted token; parity cannot be established from metadata.
- The target account currently has no D1 database and no Queues. The Email Handler's queue/database remain in Operava by design.

## CEO Dashboard

- The source repository contains the dashboard Worker entrypoint and wrangler.jsonc.
- No ceo-dashboard Worker script was present in the target account's Worker inventory; therefore the dashboard is not deployed there.
- A Cloudflare Access self-hosted application exists for ceo-dashboard.imtheceomcp.workers.dev.
- Its current allow policy includes the entire operavaglobal.com email domain and has no explicit require condition. It is not a CEO-only/MFA policy. The Worker source also checks the server-side ADMIN_EMAIL claim on dashboard API routes, but the edge policy must be narrowed before production exposure.
- The dashboard's source readiness path depends on MCP /readyz; it cannot become ready until the MCP database credential is valid.

## Email Handler — live binding inventory

Deployed Worker: ceo-dashboard-emailhandlers-worker in Operava.

Observed live bindings:
- Workers AI: AI.
- D1: EMAIL_DB (database ceo-dashboard-email-handlers-test).
- Queue producer/consumer: EMAIL_QUEUE -> ceo-dashboard-email-delay-test.
- R2: EMAIL_RAW -> ceo-dashboard-email-handlers-test.
- Secrets Store: EMAIL_REVIEWER_MAP, MCP_TOKEN, MCP_URL, and the five SES SMTP settings.

The live Worker did not list these source-required bindings:
- Turso: TURSO_DATABASE_URL, TURSO_AUTH_TOKEN.
- R2: EMAIL_DOCUMENTS.
- Secrets Store: ADMIN_EMAIL, EMAIL_HASH_PEPPER, EMAIL_CONTACT_ENCRYPTION_KEY, OTP_FORWARD_TO, EMAIL_OPS_ALERT_TO.
- KV: EMAIL_ALERTS.

The underlying Operava account already contains the ceo-dashboard-email-documents-test R2 bucket and ceo-dashboard-email-alerts-test KV namespace. Its Secret Store contains the named Turso, reviewer, hash, encryption, OTP, MCP and alert secret entries. Metadata comments identify the current Turso auth token, email-handler MCP token and OTP destination as placeholders, and the reviewer map as initially empty. Secret values were not read.

The repository's Turso-oriented wrangler.jsonc already declares the missing R2, KV and Secrets Store dependencies except that it incorrectly declares MCP_URL as a plaintext Wrangler variable. This PR moves MCP_URL to the existing Operava Secret Store binding and adds a config regression test.

## Database and queue cutover risk

- Live Worker uses D1; current source uses Turso. These are different databases.
- Existing D1 case records, events, assignments, approvals and raw-object references must be reconciled and migrated before deploying the Turso-backed source.
- Active queue ceo-dashboard-email-delay-test: backlog 0.
- DLQ ceo-dashboard-email-delay-test-dlq: backlog 3 (204 bytes).
- Do not replay, retry, purge or delete the three DLQ messages during a config deployment.
- Do not deploy the source config until the Turso database-scoped token is replaced and readiness passes, and the D1-to-Turso data/queue reconciliation plan is completed.

## Release blockers

1. Replace placeholder Operava TURSO_AUTH_TOKEN with a database-scoped read/write token for ceo-dashboard-emailhandlers.
2. Provision the same restricted email-handler service token in target EMAIL_HANDLER_TOKEN and Operava MCP_TOKEN; verify positive and negative authenticated requests.
3. Configure a valid OTP forwarding destination and reviewer map; preserve OTP bypass behavior and human approval gates.
4. Align live MCP EMAIL_HANDLER_TOKEN binding with the dedicated target secret named EMAIL_HANDLER_TOKEN.
5. Migrate/reconcile the live D1 case/event/assignment/approval data and outstanding queue/DLQ state before switching the Email Handler to Turso.
6. Bind the existing document R2 bucket, KV namespace, Turso secrets and required Secrets Store dependencies by deploying the tested source config only after the migration gate passes.
7. Narrow the dashboard Access policy to the CEO identity and require the intended MFA/strong authentication control; then deploy the dashboard Worker and verify unauthenticated/non-CEO denial.
8. Run end-to-end intake, department-context MCP handoff, AI evaluation, reviewer approval, timing gate, SES test, reply threading and audit tests.

## Monitoring snapshot

- MCP/Bridge Worker resources: present; bridge workers.dev enabled.
- CEO Dashboard Worker: absent from target account inventory.
- Email Handler Worker: deployed, but live binding set is older than source configuration.
- Source email queue: 0 backlog; DLQ: 3.
- Existing test cases: two previously observed, still not confirmed complete by this infrastructure inventory.
- Runtime HTTP readiness, positive authenticated MCP handoff and SMTP delivery remain unverified in this recheck environment.

No resources were modified and no production deployment was performed.