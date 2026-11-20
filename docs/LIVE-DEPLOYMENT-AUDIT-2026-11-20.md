# Live Deployment Audit — 2026-11-20

This document records an infrastructure/API audit of the connected Cloudflare accounts and the two source repositories. It is a snapshot, not a production-readiness certification. Secret values were not read or exposed.

## Canonical ownership

- MCP backend: Cloudflare account IM THE CEO MCP (c4fb0f1a45448747477cfc2749ab22ab), Worker im-the-ceo-mcp.
- MCP bridge: same account, Worker im-the-ceo-mcp-bridge, service binding MCP -> im-the-ceo-mcp.
- CEO Dashboard source: DevJel/CEO_DASHBOARD-.
- MCP source: DevJel/IM_THE_CEO_MCP.
- Email Handling source: DevJel/CEO_DASHBOARD-, workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/.
- Email Routing zone and deployed Email Handler remain in Jelvan - Business - Operava (d33b1b4666f334f763903c86728a3e74). The email Worker must remain attached to the account that owns the receiving zone unless the mail-routing architecture is deliberately changed.

## Live MCP account findings

The target account default Secrets Store is 5ee7e9a0c61143849ce9e226fdd30393. The inventory contains 23 active secret names, including MCP_TOKEN and MCP_URL. Values are write-only and were not inspected.

The deployed im-the-ceo-mcp Worker has these verified bindings:
- MCP_TOKEN -> target store secret MCP_TOKEN
- MCP_URL -> target store secret MCP_URL
- EMAIL_HANDLER_TOKEN -> target store secret MCP_TOKEN (compatibility alias used by the MCP code)
- Existing CEO, GM, WQC and Turso bindings remain present.

The deployed im-the-ceo-mcp-bridge Worker has a service binding to im-the-ceo-mcp. Its workers.dev subdomain is disabled. The core MCP Worker workers.dev subdomain is enabled. The target account has no zone, no Pages project, no D1 database and no Queue. It has one R2 bucket, i-am-the-ceo.

The live HTTP readiness request could not be completed from the audit execution environment because outbound requests to workers.dev were blocked. Therefore database readiness, authenticated MCP calls and token parity have not been end-to-end verified.

## Live CEO Dashboard findings

No ceo-dashboard Worker was found in any connected Cloudflare account, and no CEO Dashboard Pages project was found in any connected account. The repository README/HANDOVER describe a dashboard Worker architecture, but the live Worker deployment was not found during this audit. Treat the Dashboard as source-controlled but not proven deployed until its actual host/account and a successful authenticated readiness check are recorded.

## Live Email Handler findings

The deployed ceo-dashboard-emailhandlers-worker is in the Operava account. Its current live bindings include Workers AI, D1 database 37ec55b4-b9c1-4f37-9faa-e840100394f7, Queue ceo-dashboard-email-delay-test, R2 bucket ceo-dashboard-email-handlers-test, the Operava-account reviewer map and token secrets, and SES SMTP secrets.

Important differences from the repository current Turso-oriented Worker source/config:
- Live deployment still binds D1 as EMAIL_DB; it is not the Turso deployment described in the current source README.
- Live settings show only the EMAIL_RAW R2 binding; the source config also expects EMAIL_DOCUMENTS.
- Live MCP_URL is currently a plain-text binding pointing at https://im-the-ceo-mcp-bridge.imtheceomcp.workers.dev.
- Live MCP_TOKEN is a Secret Store binding in the Operava account, not the target MCP account Secret Store.
- The MCP bridge workers.dev subdomain is disabled, so the configured Email Handler URL is not currently a verified reachable endpoint.
- The source code has now been updated to accept either a Secrets Store MCP_URL binding (.get()) or the legacy string during staged migration, validate HTTPS origin form, and fail closed when missing. The deployed Worker still has the legacy plain-text binding; the repository wrangler.jsonc still needs the intended account-local Secret Store reference and value provisioned.
- The current source wrangler.jsonc expects Turso, two R2 buckets, and additional settings; those do not match the live deployed binding inventory.

Cross-account note: Cloudflare Secrets Store bindings are account-scoped. The Operava Email Handler cannot directly bind to the MCP account Secrets Store. If the Email Handler remains in Operava to receive operavaglobal.com mail, its MCP endpoint/token must be provisioned as an explicitly managed, least-privilege copy in the Operava account, or the inbound email architecture must be redesigned. Do not assume the target store secret is shared across accounts.

## Security and release gates

1. Keep the currently working Email Routing Worker and source data intact until the replacement passes tests.
2. Resolve the bridge URL design: enable and verify the bridge endpoint or point the Email Handler at the core MCP endpoint. Keep the URL in the intended Secret Store binding and update source code to call .get().
3. Establish a deliberately provisioned, least-privilege email-handler credential in both runtimes; verify authentication with positive and negative tests. Secret values cannot be compared by reading them back.
4. Decide whether Email Handler stays D1 or migrates to Turso. Do not deploy a Wrangler config that silently changes the database binding.
5. Inventory and migrate the missing document bucket, D1/Turso data, Queue/DLQ, reviewer map, and KV state before switching traffic.
6. Deploy the CEO Dashboard Worker/Pages from the source repository only after confirming its host, Access policy, secrets and MCP endpoint. Verify unauthenticated and non-CEO denial.
7. Run MCP healthz and readyz, MCP role tests, email department-context tests, SMTP diagnostic to a controlled mailbox, duplicate/idempotency tests, approval/hash tests, and data-retention checks.
8. Keep logs redacted and avoid storing email bodies, credentials, OTPs or employee-sensitive data in logs. Verify attachment malware scanning, bounce/complaint processing and retention/deletion controls before production.

## Audit status

- MCP binding inventory: verified.
- MCP Bearer authorization parser: corrected in the live Worker and source; regression test added to MCP CI.
- MCP secret inventory: verified by names/status only; values not inspected.
- Bridge service binding: verified; public workers.dev endpoint disabled.
- Dashboard live deployment: not found in connected Cloudflare accounts.
- Email Handler live binding inventory: verified; does not match current repository deployment config.
- Runtime readiness/authentication/SMTP: not verified due outbound request restrictions and unresolved cross-account credential alignment.
- No source databases, buckets, queues, workers or secrets were deleted in this audit.