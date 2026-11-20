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
- Dashboard UI uses the actual MCP resource names and compact overview projections.
- Direct MCP client sends one stateless JSON-RPC request per operation.
- Read cache is short-lived and deduplicated; CEO private memory is no-store in the browser.
- Canonical geometric SVG mark, nonce-based CSP, skeleton shimmer, connection animation and reduced-motion support.
- Data access matrix, sync/cache contract, documentation, manual and AI instructions are present.
- Latest dashboard branch CI passes TypeScript typecheck and Wrangler dry-run.

## Production blockers
- Cloudflare Access team/application and audience are not configured.
- TURSO_DATABASE_URL Secret Store value is now active and points to the dedicated Sydney database.
- TURSO_DATABASE_TOKEN remains the earlier write-only value. The deployed MCP /readyz currently returns HTTP 503 until a database-scoped read/write token for ceo-dashboard is set.
- Dashboard Worker has not been deployed.
- Full write workflows remain disabled in the dashboard; it is a read-only client.
- GM/WQC reviewer tokens must be provisioned only to their own runtimes.

## Acceptance
- CEO Access session and email allowlist succeed; non-CEO denied.
- Dashboard /readyz and /api/readiness report database ready.
- Browser network inspection confirms no secrets returned.
- Concurrent navigation/refresh requests produce one in-flight request per route.
- Private memory response has Cache-Control: private, no-store and is not written to browser storage.
- Backend errors are sanitized; private content is absent from logs.

- Wrangler observability config disables invocation logs, log persistence and traces, redacts query strings and samples metrics at 10%.
