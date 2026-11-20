# CEO Dashboard ↔ IM THE CEO MCP integration

## Service boundary
- Dashboard Worker: `ceo-dashboard` in Cloudflare account `IM THE CEO MCP`.
- Backend Worker: `im-the-ceo-mcp` in the same account.
- Dashboard browser never receives MCP credentials or Turso credentials.
- Dashboard Worker reads `CEO_MCP_URL` and `CEO_DASHBOARD_CLIENT_TOKEN` through Cloudflare Secrets Store bindings `MCP_URL` and `MCP_TOKEN`.
- MCP Worker reads the dedicated database URL/token and three scoped service credentials through asynchronous Secrets Store `.get()` calls.

## Connection setup
Set the Secrets Store secret `CEO_MCP_URL` to:
`https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp`

The dashboard Worker must have `MCP_URL` and `MCP_TOKEN` Secrets Store bindings. The MCP Worker must have the database and role-token bindings. Do not add any of these values to `vars`, the frontend, build artifacts or logs.

## Authentication layers
1. Cloudflare Access JWT protects every dashboard `/api/*` route. Configure the Access application and audience; allow only the CEO identity.
2. Dashboard Worker calls MCP with the CEO dashboard service token.
3. MCP derives the role from the service credential; clients cannot choose a role in JSON.
4. GM and WQC review credentials are isolated and must be delivered only to their respective reviewer runtimes.

## Current dashboard routes
- `GET /api/overview`
- `GET /api/resources`
- `GET /api/resource?uri=mcp://...`
- `GET /api/report?id=...` — CEO-only report detail for approved-content exports; MCP verifies reviewer integrity.
- `GET /api/tools`
- `POST /api/tool` (read-only tool allowlist)
- `GET /healthz` (liveness and binding-presence metadata only)

## Backend coverage
The MCP Worker currently provides dashboard reads, MCP resource/tool discovery, CEO-only private-memory reads/writes, report submission/detail/review, approved DIOLE lesson storage, and audit reads. The department directory and directive register now have CEO-only read projections. Other modules use bounded overview projections. Full create/update/close/action workflows remain disabled until preview/confirm/idempotency/audit flows and module-specific permissions are implemented. Consequential actions remain disabled until preview/confirm/idempotency/audit flows and module-specific permissions are implemented.

## Access prerequisite
The dashboard code verifies Cloudflare Access JWT signatures and audience. The Access team domain and application audience must be configured in Worker vars and the Access application must be created with a CEO-only policy. Until those values and the Access app exist, dashboard API calls intentionally fail closed. Do not deploy an allow-all Access policy to make the UI appear connected.
