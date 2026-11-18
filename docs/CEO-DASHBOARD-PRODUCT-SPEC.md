# CEO Command — Product and Feature Specification

**Product:** CEO Command / Executive Center  
**Repository:** `DevJel/CEO_DASHBOARD-`  
**Backend authority:** `DevJel/IM_THE_CEO_MCP`  
**Cloudflare account:** IM THE CEO MCP (`c4fb0f1a45448747477cfc2749ab22ab`)

## 1. Product purpose

A private executive workspace for the CEO to inspect organizational state, receive reviewed reports, make and track decisions, set direction, and maintain CEO-private memory. The dashboard is a presentation and controlled client layer. The MCP backend remains the authoritative source for organizational records, policies, permissions, workflow state, audit history, private memory and learning.

The interface must never invent a KPI, report, approval, status, notification, department result or successful action. Every value must be sourced, timestamped where applicable, and visibly distinguish live data from unavailable integration or stale data.

## 2. Design system and interaction standards

- Premium executive visual language: charcoal / graphite surfaces, restrained orange accent, white primary text, muted gray secondary text.
- No pure-black walls, excessive gradients, oversized mobile headers, or low-contrast labels.
- Responsive desktop sidebar and compact mobile navigation; preserve the same information architecture across breakpoints.
- Clear page title, purpose, data source, last-updated time, and state on every module.
- Loading uses a centered, non-blocking overlay/skeleton; do not blank the page or replace the application shell. Errors preserve navigation and offer retry.
- Every control must have a real backend action or be clearly disabled with the missing dependency explained. No fake toast, simulated queue, local-only approval, or pretend save.
- Destructive and consequential operations require preview, explicit confirmation, authorization, idempotency key, and audit record.
- Use accessible keyboard focus, semantic controls, labels, reduced-motion support and responsive touch targets.

## 3. Authentication and session

The public `/` route is a branded sign-in landing page. The primary action goes to `/session`, which must be protected by a Cloudflare Access application. Access performs identity-provider authentication and MFA; the dashboard does not collect passwords or OTPs in browser code.

The Worker independently verifies the Access JWT on `/session` and every `/api/*` request: signature, RS256 algorithm, issuer, audience, expiry, and CEO email allowlist. Only an explicitly authorized CEO identity may enter. Session pages and API responses use no-store caching.

**Required Access path coverage:** protect `/session` and `/api/*`; keep only the branded `/` sign-in landing public. If the Access application protects the entire hostname, the public branded landing page will be intercepted and will not render. Do not weaken API protection to make the landing page visible.

Sign-out should use Cloudflare Access logout and return to `/`. Do not store bearer tokens in localStorage, sessionStorage, query parameters or browser JavaScript.

## 4. Seventeen executive modules

Each module has a required capability contract. A module is not "live" merely because a navigation item exists.

| # | Module | Required capability | Source / status |
|---:|---|---|---|
| 1 | Overview | Executive summary, verified KPIs, critical priorities, compliance and organizational health | Existing `mcp://ceo/dashboard`; fields must be source-defined |
| 2 | Executive Inbox | Search, triage, assign, escalate, acknowledge and close incoming executive items | MCP inbox resource and action tools required |
| 3 | Departments | Organization chart, department charter, authority, reporting line and department status | Existing org-chart/reporting-chain/department resources; department detail reads need coverage |
| 4 | Reports & Intelligence | Report list, immutable version, source provenance, attachments, reviewer evidence and decision context | Existing report standards resources; report-record API and dual-review enforcement required |
| 5 | Decisions | Decision register, options, impact, owner, deadline, rationale, status and outcome | MCP decision resources/tools required |
| 6 | Approvals | Approval matrix, pending requests, approver, evidence, decision, timestamp and audit trail | Existing approval matrix; request lifecycle tools required |
| 7 | Strategy & Goals | Strategic pillars, objectives, key results, owners, targets, actuals and review cadence | MCP strategy/OKR resources/tools required |
| 8 | Projects & Initiatives | Portfolio, sponsor, accountable owner, milestones, dependencies, budget, status and outcomes | MCP project resources/tools required |
| 9 | Risks & Issues | Risk register, severity, likelihood, mitigation, owner, incident status and escalation | MCP risk/incident resources/tools required |
| 10 | CEO AI / Command | CEO-authorized conversational interface, tool preview, permission checks, execution and trace | MCP CEO command tool and scoped tool policy required; discovery alone is not a command interface |
| 11 | Organizational Learning / DIOLE | Proposed lessons, GM/WQC review, approved learning, outcomes and version history | DIOLE APIs required; approved lessons only |
| 12 | Directives | Draft, preview, issue, recipient acknowledgement, due date, progress and closure | MCP directive lifecycle tools required |
| 13 | Audit & Governance | Append-only event timeline, actor, action, target, before/after reference, correlation ID and export | MCP audit query/export API required |
| 14 | Notifications | Alerts, severity, delivery channel, preferences, acknowledgement and follow-up | MCP notification API required |
| 15 | CEO Private Memory | CEO-only read/write, retrieval, provenance, retention, correction and deletion workflow | Dedicated CEO-private memory API and strict authorization required |
| 16 | Agenda & Calendar | CEO agenda, deadlines, meeting preparation, calendar sync and compliance dates | Compliance calendar exists; personal calendar integration/API required |
| 17 | Settings & Security | Identity, session, integrations, MCP health, tool permissions, data export and audit configuration | Existing branding/tool registry resources; admin configuration APIs required |

## 5. CEO governance model

- CEO private memory belongs only to the CEO identity and must never be copied into department memory or general agent context.
- Department records remain within their department scope and declared reporting relationships.
- The General Manager (GM) and Work Quality Checker (WQC) are direct reports to the CEO and peers to one another.
- Any report intended for CEO presentation must pass both GM review and WQC review. Both approvals must bind to the exact same immutable report version and content hash.
- A missing, stale, mismatched, rejected or revoked review blocks the report from every CEO presentation, API, export, notification and cache surface.
- Report authors and agents cannot self-approve. The dashboard cannot manufacture or override reviewer evidence.
- DIOLE may learn only from lessons that have passed the required review and approval workflow. Learning cannot autonomously change system prompts, permissions, policy, tool access or organizational authority.
- Department agents cannot inspect MCP source, secrets, private CEO memory, policy internals, access rules or their own hidden instructions.

## 6. MCP client and API contract

The dashboard Worker is a least-privilege MCP client. It must use a dedicated dashboard client token, never an MCP administrator credential.

Current dashboard routes:
- `GET /api/overview`
- `GET /api/resources`
- `GET /api/resource?uri=mcp://...`
- `GET /api/tools`
- `POST /api/tool` — current read-only allowlist only
- `GET /healthz`

All API routes except the deliberately non-sensitive health endpoint require Cloudflare Access JWT verification. Resource reads are URI allowlisted. Tool calls are deny-by-default and only the explicitly approved read-only tools are available. Never expose a generic arbitrary MCP proxy.

Required future API conventions:
- JSON responses with stable schemas and `requestId`.
- No-store for private or authorization-sensitive data.
- Structured error codes without secrets or stack traces.
- Cursor pagination, bounded page sizes, filtering and sort allowlists.
- Every mutation accepts an idempotency key and records actor, authorization decision and audit reference.
- Optimistic concurrency or immutable version checks for report, approval and decision workflows.
- Explicit freshness metadata and source provenance.
- Strict output redaction and schema validation before returning data to the browser.

## 7. Current implementation truth

The current repository contains a 17-module responsive shell, Cloudflare Access JWT verification, a server-side MCP HTTP adapter, allowlisted MCP resources, read-only tool allowlist, a premium sign-in landing page and an Access-verified `/session` route.

The current MCP repository was last inspected as a Node/TypeScript stdio server without a deployed Streamable HTTP endpoint. Therefore the dashboard cannot be considered live-connected until a compatible authenticated HTTP transport is deployed and an end-to-end request succeeds.

Several modules in the table above have no corresponding MCP resource or action API yet. They must display an honest "integration not available" state until those APIs exist. The UI specification is not proof of backend implementation.

## 8. Acceptance checklist

- [ ] Public sign-in landing renders at `/`; session route and all APIs are Access-protected.
- [ ] Unauthorized and non-CEO identities cannot obtain dashboard HTML or API data.
- [ ] Access JWT signature, issuer, audience, expiry and allowlist checks pass.
- [ ] No credentials are embedded in client code, URLs, logs or repository.
- [ ] MCP endpoint uses HTTPS and dedicated dashboard client token.
- [ ] MCP resource and tool allowlists are tested for both allowed and denied cases.
- [ ] All displayed records include provenance and freshness.
- [ ] GM and WQC approval evidence is verified by MCP against the same report version/hash.
- [ ] No unreviewed report can leak through export, notification, cache or alternate endpoint.
- [ ] CEO private memory is isolated from all department and agent scopes.
- [ ] Consequential operations enforce preview, confirmation, authorization, idempotency and audit.
- [ ] Every navigation module has a documented backend contract and explicit live/unavailable state.
- [ ] Mobile, keyboard, contrast, reduced-motion and loading/error states pass QA.
- [ ] Typecheck, Worker dry-run, unit tests, security tests and end-to-end tests pass.
- [ ] Production deployment and live connectivity are verified before announcing readiness.
