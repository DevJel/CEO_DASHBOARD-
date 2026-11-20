# CEO Dashboard — User and Operations Manual

## CEO access
1. Open the dashboard hostname protected by Cloudflare Access.
2. Authenticate using the CEO-only Access policy.
3. The Worker verifies the Access JWT and server-side CEO email allowlist.
4. If Access fails or email does not match, protected APIs remain blocked.

## Dashboard usage
- Overview and supported modules read the authoritative MCP projection.
- Reports distinguish approved reports from those awaiting GM/WQC review.
- CEO Private Memory is fetched only when opened and is not stored in persistent browser storage.
- Repeated refreshes are deduplicated; concurrent identical reads reuse one request.
- Empty data is shown as empty. Unsupported workflows are explicitly unavailable.
- Use the connection indicator and Settings & Security readiness view to diagnose service state.

## Deployment
1. Confirm MCP /readyz returns 200.
2. Configure Cloudflare Access team domain and application audience.
3. Ensure the Access app allows only the CEO identity.
4. Ensure ADMIN_EMAIL, CEO_MCP_URL and CEO_DASHBOARD_CLIENT_TOKEN are correct in Secrets Store.
5. Ensure bindings MCP_URL, MCP_TOKEN and ADMIN_EMAIL are configured.
6. Run npm run typecheck and Wrangler dry-run.
7. Deploy only after review and acceptance.
8. Verify /healthz, /readyz, non-CEO denial and authenticated /api/readiness.

## Cache behavior
- Browser memory cache: 5 seconds for ordinary projections.
- Worker isolate cache: 4–5 seconds for bounded MCP reads; discovery metadata up to 30 seconds.
- CEO private memory: no browser cache and one-second isolate cache keyed to CEO Access subject.
- No shared cache, localStorage, IndexedDB or service-worker storage.
- Data may lag the database by the short cache TTL. Use explicit refresh for a fresh read.
- Any future mutation route must invalidate affected cache keys.

## Troubleshooting
- Liveness 200 and readiness 503: MCP or Turso is not ready.
- 403 on /api: verify Access issuer/audience, JWT and CEO email allowlist.
- 502 on /api: MCP transport/token/readiness problem; check MCP /readyz.
- Module unavailable: its dedicated backend workflow is not enabled. Do not create fake rows in the browser.

## Observability privacy
Keep invocation logs, log persistence and traces disabled. Query-string redaction must remain enabled. Use aggregate platform metrics and the readiness endpoints; do not enable request-body logging for troubleshooting.
