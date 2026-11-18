# CEO Dashboard — Engineering Handover

## Repository boundary
- Dashboard: DevJel/CEO_DASHBOARD-.
- Backend: DevJel/IM_THE_CEO_MCP.
- Dashboard is a client only; it never queries Turso directly.
- MCP is the source of truth for data, authorization, governance and audit.

## Integration
- MCP endpoint: https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp.
- MCP readiness: https://im-the-ceo-mcp.imtheceomcp.workers.dev/readyz.
- Cloudflare account: dedicated IM THE CEO MCP.
- Bindings: MCP_URL -> CEO_MCP_URL; MCP_TOKEN -> CEO_DASHBOARD_CLIENT_TOKEN; ADMIN_EMAIL -> ADMIN_EMAIL.

## Implemented
- Dashboard UI uses real MCP resource names and compact overview projections.
- Direct MCP client sends one stateless JSON-RPC request per operation.
- Read cache is short-lived and deduplicated; CEO private memory is browser no-store.
- Branded geometric SVG mark and restrained shimmer/status motion are included.
- TypeScript and Wrangler dry-run passed on the UI reconstruction commit; rerun CI on current head after the latest private-memory cache change.

## Production blockers
- Cloudflare Access team/application and audience are not configured.
- MCP /readyz previously failed because the bound Turso token did not authenticate to the new CEO DB.
- Dashboard Worker has not been deployed.
- Full write workflows are intentionally not exposed.
- Run current CI and access-boundary tests before deployment.

## Acceptance
- CEO Access session and email allowlist succeed; non-CEO denied.
- Dashboard /readyz and /api/readiness report database ready.
- Browser network inspection confirms no secrets returned.
- Concurrent navigation/refresh requests produce one in-flight request per route.
- Private memory response has Cache-Control: private, no-store and is not written to browser storage.
- Backend errors are sanitized; private content is absent from logs.
