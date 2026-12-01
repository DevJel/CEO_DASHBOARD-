# Dashboard Repository Map, Integration Boundaries & Release Status

**Reviewed:** 2026-12-02  
**Repository:** `DevJel/CEO_DASHBOARD-`  
**Target Cloudflare account:** IM THE CEO MCP `c4fb0f1a45448747477cfc2749ab22ab`  
**Release state:** **BLOCKED — Dashboard Worker not verified deployed**

This file is the canonical folder and ownership map for the Dashboard repository. The MCP backend remains the authority for identities, permissions, decisions, approvals, executive memory and audit data.

## 1. Service boundary

- This repository owns the CEO Command web interface, dashboard-side Access/JWT checks, presentation, and the email-review proxy client.
- `DevJel/IM_THE_CEO_MCP` owns authoritative MCP APIs, agent execution, task/report approvals, policies, compliance, database migrations and the dedicated CEO Email Handler Worker.
- The CEO Email Handler's canonical source is `IM_THE_CEO_MCP/email-handler/`, with worker name `im-the-ceo-email-handler`. The legacy Worker folder in this repository is not its source of truth.
- `workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/` is a legacy Operava/test implementation. Its Wrangler config, D1/SES bindings, templates and docs must not be used for the dedicated CEO runtime. Do not deploy it in the CEO account and do not connect it to Operava resources as a shortcut.
- Do not place any Dashboard, MCP or CEO Handler production resource in the Operava business Cloudflare account.

## 2. Folder ownership

| Path | Responsibility | Release rule |
|---|---|---|
| `src/index.ts` | Dashboard Worker entrypoint, routes, Access validation and MCP client | Main deployment entrypoint; all privileged calls reauthorized by MCP |
| `src/departments/email-handling/` | Dashboard-side email review policy/router integration | Must match MCP Handler API contract; no separate source of truth for case state |
| `src/brand/` | Dashboard brand assets | Static presentation only; never store secrets |
| `departments/email-handling/` | Email handling API, policy, data model, workflow and security documentation | Keep aligned with canonical Handler in MCP repo |
| `migrations/email-handling/` | Historical Dashboard-side email schema | Not the canonical Handler database migration chain |
| `docs/` | Product, UI, security, integration and release docs | Dated deployment evidence; distinguish intended vs live |
| `tests/` | Dashboard/email policy, routing, security and DB source tests | Required CI release evidence |
| `.github/workflows/validate.yml` | PR/push validation | Must not require unavailable live production dependencies for unit tests |
| `.github/workflows/deploy.yml` | Explicit, manually confirmed production deployment | Keep readiness gates; no automatic production deploy |
| `workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/` | Legacy test/Operava Worker only | Quarantined from CEO production; do not deploy |

Do not physically move or delete the legacy worker until all historical dependencies, references and rollback needs have been reconciled. Its explicit legacy status is safer than an unreviewed destructive cleanup.

## 3. Canonical system flow

```mermaid
flowchart TB
  CEO[CEO browser] --> ACCESS[Cloudflare Access identity + MFA]
  ACCESS --> DASH[CEO Dashboard Worker]
  DASH --> MCP[IM THE CEO MCP Core]
  MCP --> AUTHZ[Server-side role / policy / workflow authorization]
  AUTHZ --> DB[(Core Turso database)]
  HANDLER[Independent CEO Email Handler] --> HDB[(Dedicated Handler Turso database)]
  HANDLER --> Q[CEO email queue + DLQ]
  HANDLER --> MCP
  Q --> REVIEW[AI evaluation and agent review]
  REVIEW --> MCP
  MCP --> GM[General Manager agent]
  MCP --> WQC[Work Quality Checker agent]
  GM --> GATE{Required approvals}
  WQC --> GATE
  GATE -->|Same artifact/version/hash approved| DASH
  GATE -->|Missing, mismatch, reject or CEO-reserved| HOLD[Hold / request changes / CEO escalation]
```

GM is an AI agent in the MCP, not a Dashboard user or email account. WQC is intended to be a separate AI agent. At this review, the MCP reviewer API and WQC credential exist, but a registered executable WQC agent was not found. The diagram shows the intended flow, not proof that WQC is live.

## 4. Email Handler separation

Canonical CEO Handler:
- Repository: `DevJel/IM_THE_CEO_MCP`
- Source: `email-handler/src/index.js`
- Wrangler config: `email-handler/wrangler.jsonc`
- Worker: `im-the-ceo-email-handler`
- Dedicated Turso DB: `im-the-ceo-email-handler`
- Dedicated queue, DLQ, R2 and KV resources in the CEO account.

Legacy-only path:
- `workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/`
- Historical Operava/test D1, R2, queue and SES setup.
- Not a dependency, deployment artifact, secret source or mail provider for the CEO Handler.

The Dashboard may proxy permitted email review actions to the canonical Handler, but it must never accept browser-supplied reviewer roles, approvals, sender identity or case ownership as authority. MCP/Handler must validate the credential and actor server-side.

## 5. Dashboard security contract

- Cloudflare Access protects the Dashboard; its exact CEO identity policy and MFA enforcement must be verified in live Access settings.
- Dashboard verifies Access JWT issuer, audience, signature and expiration and applies the CEO allowlist.
- Dashboard service-to-service calls use a separate least-privilege client credential. No MCP/Turso/Handler secret may be sent to browser JavaScript.
- MCP rechecks role, scope, target, action hash, approval state and expiry for every privileged mutation.
- Mutations require CSRF/origin controls, payload limits, schema validation, idempotency and audit correlation.
- On MCP/Turso outage, show unavailable/stale state; never present cached or placeholder data as current.
- Never put secrets, OTPs, raw message bodies or unnecessary personal data in logs.

## 6. Current known release blockers

- [ ] Dashboard Worker `ceo-dashboard` not yet verified deployed in the dedicated CEO Cloudflare account.
- [ ] Core Turso runtime authentication and `/readyz` must pass with a database-scoped token.
- [ ] Dashboard-to-MCP authenticated requests and MCP role/scope enforcement must pass end-to-end.
- [ ] Dashboard email-review proxy secret is referenced by config; provision and verify it only if the deployed route uses it, with a unique value and rotation plan.
- [ ] CEO Access exact identity and MFA posture need live positive/negative verification.
- [ ] Canonical Handler Turso auth token is missing from the last verified binding inventory; Handler DB read/write health must pass.
- [ ] Independent CEO-owned inbound/outbound email provider and sender identity are not yet validated. Operava SES and Operava mail routing are prohibited dependencies.
- [ ] WQC executable agent and full dual-review pipeline are not complete in the MCP source.
- [ ] The deploy workflow currently installs with `npm install`; no committed package lockfile was found in the repository tree during this review. Reproducible lockfile-based installs should be added and validated before release.
- [ ] Run full clean-checkout typecheck, tests, Wrangler dry runs, auth-negative tests and end-to-end email/report/approval flows.
- [ ] Record exact Worker versions, test runs, Access policy export, Turso health, migration counts and rollback evidence.

## 7. Documentation index

- `README.md`: product overview and current deployment status.
- `docs/CEO-DASHBOARD-PRODUCT-SPEC.md`: product scope.
- `docs/CEO-DASHBOARD-OPERATIONS.md`: operations.
- `docs/CEO-DASHBOARD-SECURITY-RUNBOOK.md`: security and incident procedures.
- `docs/MCP-INTEGRATION.md`: MCP integration.
- `docs/EMAIL-REVIEW-PROXY-SECURITY.md`: email proxy trust boundary.
- `departments/email-handling/`: email workflow and API contracts.
- `docs/PRODUCTION-READINESS-GATE.md`: release gate.
- This file: folder ownership, legacy isolation and current blockers.

## 8. Status vocabulary

Documented is not implemented; implemented is not tested; tested is not deployed; deployed is not production-ready. Use a status only when backed by evidence. Keep dated historical audit files as immutable records and add new rechecks rather than rewriting history.

**Current release label: BLOCKED — not production-ready.**
