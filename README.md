# CEO Dashboard

A separate Cloudflare Worker application for the CEO executive interface. The dashboard is a client of `DevJel/IM_THE_CEO_MCP`; the MCP remains authoritative for executive data, private memory, governance, report approvals and audit history.

## Architecture

```text
CEO browser
  │ Cloudflare Access — CEO identity + MFA
  ▼
CEO Dashboard Worker
  │ Secrets Store: CEO_MCP_URL + CEO_DASHBOARD_CLIENT_TOKEN
  ▼
IM_THE_CEO_MCP Worker — authenticated JSON-RPC over HTTPS
  │ dedicated Turso database (Sydney)
  ▼
Executive records, review gates, private memory and audit events
```

The dashboard never connects directly to Turso. Browser code receives neither MCP credentials nor database/reviewer credentials. No dashboard-side copy of authoritative business records is created.

## Cloudflare account and bindings

Both Workers target the dedicated **IM THE CEO MCP** Cloudflare account `c4fb0f1a45448747477cfc2749ab22ab`. The dashboard Worker is named `ceo-dashboard`; the backend Worker is `im-the-ceo-mcp`.

The dashboard uses Cloudflare Secrets Store bindings:

| Worker binding | Secrets Store secret | Purpose |
|---|---|---|
| `MCP_URL` | `CEO_MCP_URL` | Exact HTTPS MCP endpoint |
| `MCP_TOKEN` | `CEO_DASHBOARD_CLIENT_TOKEN` | Least-privileged dashboard identity |
| `ADMIN_EMAIL` | `ADMIN_EMAIL` | CEO email allowlist |

The Access issuer and audience are ordinary non-secret Worker variables `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. They must be set to the actual Cloudflare Access team domain and application AUD. Do not put secret values in Wrangler vars, source code, GitHub or chat.

Approved MCP endpoint:
`https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp`

The Worker additionally pins the HTTPS host and `/mcp` path in code. Do not point it at the stdio server or an unrelated Worker.

## Security and governance

- Every `/api/*` request validates the Cloudflare Access JWT signature, issuer, audience, expiry, not-before and subject.
- The verified Access email must match the server-side `ADMIN_EMAIL` secret.
- MCP calls use a dedicated CEO dashboard service token, resolved server-side from Secrets Store.
- The MCP derives roles from independent service credentials; browser-supplied roles are never trusted.
- The dashboard exposes only an allowlist of read-only MCP tools.
- CEO private memory is fetched only when its page is opened, never included in overview, and returned with `private, no-store`.
- Approved reports are supplied by the MCP only after GM and WQC approve the exact same report version and SHA-256 content hash.
- No consequential write actions, approvals, directives or policy changes are simulated in the UI.
- Backend exceptions are sanitized before reaching the browser.
- No localStorage, IndexedDB, Cache API or service-worker persistence is used for executive data.

## Dashboard modules

The interface includes the executive overview, inbox, departments, reports/documents, decisions, approvals, goals, projects, risks/incidents, CEO AI information, DIOLE lessons, directives, audit, notifications, CEO private memory, agenda and security/readiness.

The current MCP Worker supplies live read projections for the overview, inbox, decisions, goals, projects, risks, notifications, agenda, approved/pending reports, approved lessons, audit and CEO private memory. Departments and directives now have CEO-only read-only views. Department exposure is limited to the canonical department-key directory; directives expose metadata only. Create/dispatch/edit actions remain disabled until complete MCP authorization, preview/confirmation, idempotency and audit workflows are implemented.

## Operava Global Email Handling Department

The repository owns a separate department policy module at `src/departments/email-handling/` with its full governance and operating documentation under `departments/email-handling/`. This module is **local to the CEO Dashboard Worker and is not connected to the CEO MCP**. It has no MCP resource/tool calls, no MCP token dependency and no shared MCP database writes.

The local Access-protected backend currently exposes:
- `GET /api/email-policy` — versioned policy, department aliases, SLA targets and employment-verification disclosure controls.
- `POST /api/email-policy/assess-inbound` — deterministic department/SLA/risk escalation assessment; it does not receive or send email.
- `POST /api/email-policy/evaluate` — employment-verification policy assessment. It deliberately cannot approve release because authenticated, persisted HR and Compliance approval evidence is not yet connected.

Full policy, workflows, templates, security requirements, proposed (not applied) SQL schema and implementation status are in `departments/email-handling/`. Actual mailbox ingestion, durable case management, employee/consent lookup, attachment scanning, outbound SES/Gmail delivery and SLA scheduling are not activated. Do not treat policy endpoints as a production email service or an authorization to disclose employee information.

## Local validation

```bash
npm install --no-audit --no-fund
npm run typecheck
npx wrangler deploy --dry-run --outdir=dist
npm run dev
```

GitHub Actions runs TypeScript validation and a Wrangler dry-run for pull requests and pushes. A separate manual deployment workflow is restricted to the `main` branch and requires an explicit confirmation input plus the `CLOUDFLARE_API_TOKEN` repository secret.

## Production release gates

The source and CI can be complete while the live service remains unavailable until the external account configuration is finished. Do not claim production readiness until all checks below pass:

1. MCP `/readyz` returns HTTP 200 with the dedicated Sydney database reachable.
2. `CEO_MCP_URL`, `CEO_DASHBOARD_CLIENT_TOKEN` and `ADMIN_EMAIL` exist in the intended Secrets Store.
3. The Access self-hosted application protects the dashboard hostname with a CEO-only policy and MFA.
4. `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` match that Access application.
5. Dashboard `/readyz` returns HTTP 200.
6. An authenticated CEO can load the dashboard; a non-CEO and an unauthenticated API request are denied.
7. GM and WQC reviewer credentials remain isolated to their own runtimes.
8. Negative tests prove one approval, mismatched report hashes, stale versions, rejected reviews and private-memory access are blocked.
9. No production deployment is performed until these gates pass.

See `DOCUMENTATION.md`, `MANUAL.md`, `HANDOVER.md`, `AI-INSTRUCTIONS.md` and `docs/` for the detailed contracts and operating procedures.
