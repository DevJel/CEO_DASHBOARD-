# CEO Dashboard UI → MCP/API Mapping

The dashboard is a read-only executive client. The MCP is authoritative for records, review decisions, CEO private memory and audit history. The UI must never fabricate data, approvals, readiness or action success.

## Module coverage

| Dashboard module | Live source | Current capability |
|---|---|---|
| Overview | `mcp://ceo/dashboard` | CEO-only bounded projection; includes inbox, approved reports, decisions, goals, projects, risks, notifications and agenda |
| Executive Inbox | `overview.data.inbox` | Read-only current inbox projection |
| Departments | `mcp://organization/departments` | CEO-only canonical department directory; no private department memory aggregation |
| Documents | `mcp://reports/approved` | Approved report metadata and local export/print actions |
| Reports & Intelligence | `mcp://reports/approved`, `mcp://reports/pending` | Approved and awaiting-review metadata; GM/WQC approval enforced by MCP on exact version/hash |
| Decisions | `overview.data.decisions` | Read-only decision metadata; no decision mutation |
| Approvals | `mcp://reports/pending` | Read-only report review queue; no approval action from dashboard |
| Strategy & Goals | `overview.data.goals` | Read-only goals projection |
| Projects & Initiatives | `overview.data.projects` | Read-only project projection |
| Risks & Issues | `overview.data.risks` | Read-only open-risk projection |
| CEO AI / Command | `GET /api/tools` | Read-only tool discovery; no arbitrary tool execution or conversational command endpoint |
| Organizational Learning / DIOLE | `mcp://learning/approved` | Approved lessons only |
| Directives | `mcp://directives/recent` | CEO-only read-only directive register; create/dispatch/edit disabled |
| Audit & Governance | `mcp://audit/recent` | CEO-only append-only audit read |
| Notifications | `overview.data.notifications` | Read-only unread notification metadata |
| CEO Private Memory | `mcp://ceo/private-memory` | CEO-only private read; excluded from overview and returned no-store |
| Agenda & Calendar | `overview.data.agenda` | Read-only agenda projection |
| Settings & Security | `GET /api/readiness` | Access-authenticated live readiness status |

## Dashboard Worker API

- `GET /healthz` — dashboard Worker liveness only.
- `GET /readyz` — downstream MCP/database readiness using the dashboard service identity.
- `GET /api/readiness` — Access-authenticated readiness details.
- `GET /api/overview` — CEO-only overview projection.
- `GET /api/resources` — MCP resource discovery.
- `GET /api/resource?uri=mcp://...` — strict allowlisted resource read.
- `GET /api/tools` — MCP tool discovery.
- `POST /api/tool` — only the fixed read-only tool allowlist is callable.

All `/api/*` routes verify the Cloudflare Access JWT and match the verified email to the server-side `ADMIN_EMAIL` secret. The browser never receives MCP/Turso/reviewer credentials.

## Backend limits that remain intentional

The following are read-only surfaces. Consequential actions are not enabled until the MCP provides server-enforced role/scope checks, preview/confirmation, idempotency, atomic audit, replay handling and negative/bypass tests:

- Issue/dispatch/edit executive directives.
- Approve/reject CEO decisions or approval requests.
- Mutate strategic goals, projects, risks, inbox records, agenda or notifications.
- Send email, external messages, payments, legal notices or other external side effects.
- Change roles, policies, credentials, system instructions or access permissions.

Department directory exposure is limited to the canonical list of department keys and reporting chain. Department charters, instructions and worker data remain governed by department-specific authorization and are not copied into the CEO aggregate view.

## Report publication invariant

A report is publishable only when distinct General Manager and Work Quality Checker identities approve the same report ID, version and SHA-256 content hash. The MCP and database enforce this; the dashboard cannot infer, create or override approvals. Pending, rejected, changed or hash-mismatched reports must never appear in approved report views.

## Production release status

A successful TypeScript build and Wrangler dry-run prove source validity only. Production readiness additionally requires MCP `/readyz` 200, a valid dedicated dashboard token, configured CEO-only Cloudflare Access with MFA, a matching Access email allowlist, reviewer credential isolation, and authenticated end-to-end negative tests. No production deployment is claimed until these pass.
