# CEO Dashboard

A separate Cloudflare Worker application for the CEO executive interface. The dashboard is a client of `DevJel/IM_THE_CEO_MCP`; it is not the authority for policies, executive memory, department ownership, approvals or organizational learning.

## Cloudflare account target\n\nThe Worker is explicitly targeted to the existing **IM THE CEO MCP** Cloudflare account (`c4fb0f1a45448747477cfc2749ab22ab`), matching the dedicated CEO MCP account. Wrangler `account_id` is pinned in `wrangler.jsonc`; deployments from this repository should use that account. The account's Worker inventory was checked and currently lists no deployed Workers. No existing Worker, route, D1 database, KV namespace, R2 bucket or production service is overwritten by this configuration.\n\n## Architecture

```text
CEO browser
   │ Cloudflare Access (CEO identity / MFA / application policy)
   ▼
CEO Dashboard Worker
   │ MCP_URL + MCP_TOKEN (Worker secrets; server-side only)
   ▼
IM_THE_CEO_MCP HTTP endpoint
   │ authoritative policy, department, workflow, audit and memory services
   ▼
Tenant data store
```

The dashboard never connects directly to the MCP database. It does not embed MCP credentials in JavaScript, HTML, GitHub, query strings or browser storage.

## Cloudflare Worker secrets

Configure these on the Worker that serves this dashboard:

- `MCP_URL` — HTTPS URL of the MCP Streamable HTTP endpoint.
- `MCP_TOKEN` — bearer credential issued specifically to this dashboard client, read-only by default.
- `ACCESS_TEAM_DOMAIN` — Cloudflare Access team domain, e.g. `your-team.cloudflareaccess.com`.
- `ACCESS_AUD` — Access application AUD tag for the CEO Dashboard.
- `CEO_EMAILS` — optional comma-separated CEO identity allowlist (ordinary Worker variable; do not put secrets here).

Example commands:

```bash
npx wrangler secret put MCP_URL
npx wrangler secret put MCP_TOKEN
npx wrangler secret put ACCESS_TEAM_DOMAIN
npx wrangler secret put ACCESS_AUD
```

Use the exact endpoint and client token issued by the MCP deployment administrator. Do not paste the token into GitHub or chat. Never reuse a broad administrator credential. Bind the Access application to the Worker hostname and require the CEO identity and MFA. The Worker independently verifies the signed Access JWT issuer, audience, expiry and signature.

## Important MCP deployment prerequisite

The current MCP repository documents and implements a **stdio** server entrypoint (`src/server/index.ts`). A Cloudflare Worker cannot call a stdio process over HTTPS. Before this dashboard can connect in production, the MCP must expose a supported authenticated **MCP Streamable HTTP** endpoint (or a separately deployed authenticated gateway that speaks that protocol). Do not point `MCP_URL` at a website URL or the stdio process.

The Worker connector performs MCP initialize, initialized notification, and `resources/read` for `mcp://ceo/dashboard`. It uses HTTPS only, refuses redirects, sends the token only to the configured MCP origin, and does not expose a generic browser-to-MCP proxy.

## Bindings and storage boundary\n\nNo dashboard-owned D1/KV/R2 binding is added at this stage: the MCP is the canonical source of CEO memory, department data, workflow state, review evidence and audit history. Duplicating that state in the dashboard would create competing sources of truth. The MCP connection is configured as Worker secrets (`MCP_URL`, `MCP_TOKEN`) and is server-to-server only. The Cloudflare Access identity settings are also Worker secrets. Add a Cloudflare Service Binding only after the MCP has a deployed Worker-compatible HTTP entrypoint in this same account; the current MCP repository uses STDIO, so a service binding to an unrelated existing Worker would be incorrect.\n\n## Current feature scope

- CEO-only dashboard shell, responsive charcoal/orange interface.
- Cloudflare Access JWT validation at the Worker API boundary.
- Server-side MCP connection using Worker secrets.
- Read-only retrieval of the MCP CEO dashboard resource.
- Fail-closed UI when MCP connectivity or review evidence is unavailable.
- Review-gate display only when source MCP data actually supplies review metadata; no fabricated GM/WQC approvals.
- No MCP source-code, secret, policy-admin or workflow-admin access for dashboard credentials.

## Review gate integration

The dashboard is prepared to display source-provided GM and Work Quality Checker gate metadata. The MCP remains responsible for enforcing both approvals against the same report version and content hash across every read surface. The dashboard cannot create, override or infer approval.

The current MCP main branch must be checked for the actual runtime review-gate implementation before this is called production-ready. A policy document or dashboard badge is not enforcement.

## Validate and deploy

GitHub Actions validates the Worker on pull requests and pushes to `main` using `npm run typecheck`. A manual `workflow_dispatch` deploy is available after merge. It requires the repository secret `CLOUDFLARE_API_TOKEN` with Workers Scripts edit permission scoped to the **IM THE CEO MCP** account (`c4fb0f1a45448747477cfc2749ab22ab`). The Worker deploy target is pinned in `wrangler.jsonc`.

```bash
npm install
npm run typecheck
npm run dev
npm run deploy
```

The Cloudflare API direct-upload attempt was intentionally not used because the source is TypeScript and must be bundled by Wrangler. The Worker is not yet deployed.

Create a Cloudflare Access self-hosted application for the Worker hostname before exposing it publicly. Configure CEO-only identity policy and MFA. Add the four secrets above after the MCP HTTP endpoint and client credential exist.

## Status

Dashboard Worker foundation is in a draft PR and not deployed. The MCP HTTP transport, dashboard client credential issuance, Access application and policy, Worker secrets, runtime GM/WQC enforcement, and end-to-end tests remain prerequisites for production readiness.


## Complete UI specification

See [`docs/CEO-DASHBOARD-UI-REQUIREMENTS.md`](docs/CEO-DASHBOARD-UI-REQUIREMENTS.md) for the complete module-by-module navigation, UI behavior, backend MCP contract requirements, and production acceptance checklist. The dashboard is currently a foundation; modules must not be shown as operational until supported by verified MCP resources/tools.

## Premium sign-in and executive documentation

The public root route (`/`) renders the branded CEO Command sign-in landing. Its **Continue with secure sign-in** action opens `/session`, which verifies the Cloudflare Access JWT before serving the executive application. Configure Access to protect `/session` and `/api/*`, while leaving only `/` public. The landing page does not collect passwords or OTPs.

Product and delivery documentation:
- [Product specification — all 17 modules, capabilities and governance](docs/CEO-DASHBOARD-PRODUCT-SPEC.md)
- [Security and Access runbook](docs/CEO-DASHBOARD-SECURITY-RUNBOOK.md)
- [Operations and delivery plan](docs/CEO-DASHBOARD-OPERATIONS.md)
- [Reference UI → MCP mapping](docs/REFERENCE-UI-MCP-MAPPING.md)

The login route and UI are implementation work, not proof that Cloudflare Access has already been configured or that MCP is live. Backend modules without a verified MCP API must remain unavailable rather than showing fabricated records.
