# CEO Dashboard — Technical Documentation

## Scope and ownership
This repository owns the CEO web dashboard, Cloudflare Access verification, browser UI, short-lived read caching and dashboard-to-MCP client. It does not own the executive database, MCP role policy, reviewer credentials or CEO private-memory policy. Those belong to DevJel/IM_THE_CEO_MCP.

## Architecture
Browser -> Cloudflare Access -> Dashboard Worker -> authenticated CEO MCP Worker -> ceo-dashboard Turso database.
GM and WQC reviewer runtimes connect separately to MCP. The dashboard browser calls only same-origin /api routes. The browser never receives MCP or database credentials.

## Source layout
- src/index.ts: Worker routes, Access verification, MCP client and embedded dashboard shell.
- src/brand/ceo-command.svg: canonical geometric SVG mark.
- wrangler.jsonc: account, Worker and Secrets Store bindings.
- docs: API mapping, operations, handover and design system.

## API
- GET /healthz: liveness only.
- GET /readyz: checks MCP and database readiness.
- GET /api/readiness: Access-authenticated readiness details.
- GET /api/overview: bounded executive projection.
- GET /api/resources: MCP resource discovery.
- GET /api/resource?uri=mcp://...: strict resource allowlist; private memory has no-store.
- GET /api/tools: approved tool discovery.
- GET /api/report?id=...: fetch a single report through the MCP report-detail route; approved exports re-check GM/WQC reviewer roles.
- POST /api/tool: read-only tool allowlist only.

## Synchronization and duplicate prevention
- One stateless JSON-RPC request per MCP operation; no repeated initialize/initialized handshakes.
- Worker isolate cache deduplicates identical in-flight reads and retains short-lived results keyed by Access subject and resource.
- Browser memory cache is five seconds with an in-flight promise map.
- Browser HTTP caching is private and short-lived for safe projections; no shared CDN caching.
- CEO private memory is excluded from overview and persistent browser storage, and uses private no-store.
- No background polling loop. Refresh is explicit; generation IDs prevent stale page renders.
- Dashboard exposes no mutation routes. Future mutations require server-side idempotency, preview/confirm and audit.

## Security
- Cloudflare Access JWT signature, issuer, audience, expiry, not-before and subject are checked.
- Verified email must match server-side ADMIN_EMAIL.
- MCP URL is HTTPS and host/path allowlisted.
- MCP bearer token is read from Secrets Store.
- Browser receives no MCP, Turso or reviewer secrets.
- Backend errors are sanitized.
- CSP, frame denial, no-referrer and nosniff headers are applied.
- No localStorage, IndexedDB, Cache API or service-worker persistence for executive/private data.

## Readiness
Liveness means the Worker can respond. Readiness additionally requires the MCP service and its database. A live dashboard can still be not ready; the UI must show this truthfully.
See MANUAL.md, HANDOVER.md, AI-INSTRUCTIONS.md and docs/DESIGN-SYSTEM.md.

## Observability privacy
Worker invocation logs, log persistence and traces are disabled in Wrangler configuration; query strings are redacted and metrics sampling is limited to 10%. Do not log Access assertions, bearer tokens, private-memory content or executive report bodies.
