# Uploaded CEO Dashboard UI → MCP/API Mapping

Reference: uploaded `CEO DASHBOARD.html` (demo prototype). Its visual hierarchy, 17-module navigation, dark executive theme, orange accent, responsive sidebar/mobile nav, cards and status panels are adopted as the dashboard UI direction. Demo values and local-only fake action handlers are deliberately excluded from the connected Worker.

## UI modules and current backend mapping

| Reference module | UI behavior | Current MCP resource/API | Status |
|---|---|---|---|
| Overview | KPI summary and executive data | `mcp://ceo/dashboard`, `GET /api/overview` | Resource exists; live connection depends on MCP HTTP transport/config |
| Executive Inbox | inbox/search/detail/follow-up | None | Backend contract missing |
| Departments | org chart, department detail | `mcp://organization/org-chart`, `mcp://department/{name}` | Resources exist; detail API not yet added to UI |
| Reports & Intelligence | standards/schema and reviewed report records | `mcp://report/ceo-daily`, `mcp://report/global-standard` | Schema resources exist; report records/review evidence API missing |
| Decisions | queue/history/action lifecycle | None | Backend contract missing |
| Approvals | authority matrix and requests | `mcp://approvals/matrix` | Matrix exists; request/action lifecycle missing |
| Strategy & Goals | goals, OKRs, KPI targets | None | Backend contract missing |
| Projects & Initiatives | portfolio/milestones/risks | None | Backend contract missing |
| Risks & Issues | risk and incident registers | None | Backend contract missing |
| CEO AI / Command | CEO conversational command | `GET /api/tools` | Tool discovery only; command/chat API missing |
| Organizational Learning / DIOLE | approved lessons and outcomes | `mcp://memory/company` (root descriptor only) | Learning API missing |
| Directives | draft/preview/issue/track | None | Backend contract missing |
| Audit & Governance | immutable audit timeline | None | Backend contract missing |
| Notifications | alert preferences and follow-up | overview resource only | Dedicated notification API missing |
| CEO Private Memory | private memory controls | memory root descriptor only | CEO-specific memory API missing |
| Agenda & Calendar | executive agenda/deadlines | `mcp://compliance/calendar` | Compliance calendar resource only |
| Settings & Security | health/branding/tool registry | `mcp://branding/company`, `mcp://tools/registry`, `/healthz` | Basic diagnostics only |

## Dashboard API bridge

Routes implemented in the Dashboard Worker:

- `GET /api/overview` — authenticated read of CEO dashboard MCP resource.
- `GET /api/resources` — MCP resource discovery.
- `GET /api/resource?uri=mcp://...` — authenticated MCP resource read.
- `GET /api/tools` — MCP tool discovery.
- `POST /api/tool` — tool invocation, restricted to read-only allowlist: `get_ceo_dashboard`, `get_company_policy_stack`, `check_approval_required`.
- `GET /healthz` — Worker health and whether MCP configuration exists (not a live MCP connectivity guarantee).

Every `/api/*` route requires a verified Cloudflare Access JWT assertion. Tool execution is deny-by-default. Write/action tools are not enabled.

## Current connection limitation

The CEO MCP repo's current server uses Node.js `StdioServerTransport`; it does not expose Streamable HTTP transport or a deployed HTTP endpoint. The dashboard API adapter is ready for an authenticated Streamable HTTP endpoint, but it cannot successfully reach the current stdio-only server until the MCP HTTP transport/backend is implemented and deployed. Do not report the dashboard as live-connected until a real request succeeds.

## Production UI policy

- Never render prototype/demo data as live.
- Missing module APIs render an explicit “backend API not implemented” state.
- No simulated actions, approvals or local-only success toasts.
- GM + WQC report gate is not implemented in dashboard; must be enforced by MCP backend and version/hash-bound evidence.
- CEO private memory is not exposed by current `mcp://memory/company` resource; it returns a root description only.
- Consequential actions require future backend permission checks, action preview, confirmation, idempotency and audit trail.
