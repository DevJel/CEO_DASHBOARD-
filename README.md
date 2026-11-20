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

The CEO Dashboard Worker (`ceo-dashboard`) and the MCP backend (`im-the-ceo-mcp`) remain in the dedicated **IM THE CEO MCP** Cloudflare account `c4fb0f1a45448747477cfc2749ab22ab`.

The dedicated email handler runs separately in the **Jelvan - Business - Operava** Cloudflare account `d33b1b4666f334f763903c86728a3e74` because the `operavaglobal.com` Email Routing zone is owned there. Its Cloudflare slug is `ceo-dashboard-emailhandlers-worker`; its logical service identifier is `CEO_DASHBOARD_EMAILHANDLERS_WORKER`. It binds the existing Operava Secret Store SMTP values `SES_SMTP_HOST`, `SES_SMTP_PORT`, `SES_SMTP_REGION`, `SES_SMTP_USERNAME` and `SES_SMTP_PASSWORD`. It does not copy credential values into the CEO Dashboard or MCP account.

The CEO Dashboard Worker uses Cloudflare Secrets Store bindings:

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

The repository owns the email policy module at `src/departments/email-handling/` and governance documentation under `departments/email-handling/`. The dedicated test email service now lives in `workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/`, with its own AI evaluation, GM-or-Auditor approval gate and CEO escalation flow. See that Worker's README and docs for deployment and release gates. The live test intake is a separate Cloudflare Worker with logical identifier `CEO_DASHBOARD_EMAILHANDLERS_WORKER` (deployed slug `ceo-dashboard-emailhandlers-worker`) in the Operava business Cloudflare account. The source uses a dedicated Turso database in Sydney, isolated R2 quarantine/document buckets, delayed Queue, Workers AI and the existing Operava SES SMTP secrets. The test Email Routing rule and MX records exist for the exact test address; the live Worker still needs the Turso-backed deployment after its missing credentials and reviewer configuration are completed.

The test Worker routes only `hello@testing.operavaglobal.com`; the existing root-domain catch-all is unchanged. It assigns a ticket, sends an immediate branded HTML acknowledgement, and submits the case to department routing and AI/reviewer evaluation without an intake delay. Substantive replies are never sent earlier than five minutes after receipt and are scheduled for the later of five minutes after receipt or four minutes after approval. Either GM or Auditor approval satisfies the executive review gate; mandatory category-specific HR, Compliance and Finance controls remain in force. OTP/security messages bypass ordinary processing; unsubscribes and irrelevant marketing are discarded; sensitive/high-risk cases remain subject to human review.

The separate `CEO_MCP` Worker now exposes a restricted `GET /v1/email/department-context` endpoint for the email-handler identity. It returns department-specific operating context and coordination guardrails only; it does not expose CEO private memory. The MCP account now has an active MCP_TOKEN secret and the MCP Worker EMAIL_HANDLER_TOKEN compatibility binding points to it. The Email Handler still uses an Operava-account MCP_TOKEN binding; because Secret Store values are write-only, parity between the two token values is not verified. Its deployed MCP_URL remains plain text and points to a bridge workers.dev hostname whose subdomain is disabled. Treat the integration as fail-closed until the bridge/endpoint is reachable, a least-privilege token is provisioned consistently in both account stores, and positive/negative authentication tests pass.

The local Access-protected dashboard backend continues to expose:
- `GET /api/email-policy` — policy, aliases, SLAs and disclosure guardrails.
- `POST /api/email-policy/assess-inbound` — deterministic department/SLA/risk assessment.
- `POST /api/email-policy/evaluate` — employment-verification policy decision aid; it cannot release information without independently authenticated, persisted HR and Compliance approvals.

The CEO Dashboard repository includes an Email Review module and AI Playground view, with authenticated proxy routes to the dedicated Worker. The Worker source includes reviewer APIs, GM-or-Auditor approval, CEO escalation, draft-hash checks, department approvals, seven-day thread memory, encrypted contact profiles, unsigned verifiable PDFs and department persona signatures. The deployed Worker has not yet been updated from its earlier D1 binding. The Turso auth token, restricted CEO_MCP token, OTP forwarding destination, Access reviewer configuration, actual SMTP delivery test, malware scanning, bounce/complaint handling and approved retention/deletion remain release gates. Do not disclose employee information or make contractual/legal/payment commitments automatically.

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


## Live deployment audit

The authoritative live infrastructure snapshot is [docs/LIVE-DEPLOYMENT-AUDIT-2026-11-20.md](docs/LIVE-DEPLOYMENT-AUDIT-2026-11-20.md). It supersedes any architecture prose above that implies the Dashboard Worker, Email Handler Turso migration, bridge public endpoint, or cross-account MCP authentication has already been verified. Source code and intended architecture are not proof of a deployed runtime. Do not mark the Dashboard or Email Handler production-ready until the audit release gates pass.
