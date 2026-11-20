# AI / Agent Instructions — CEO Dashboard Repository

- This repository owns only the CEO dashboard client and Access-protected Worker.
- Never add a direct Turso connection.
- Never bind Turso credentials, GM tokens or WQC tokens to this Worker.
- Resolve MCP URL, dashboard token and CEO email from Secrets Store.
- Keep MCP endpoint HTTPS and host/path allowlisted.
- Verify Access signature, issuer, audience, expiry, not-before, subject and CEO email before protected APIs.
- Never put CEO private memory in overview, browser localStorage, IndexedDB, Cache API or service-worker storage.
- Use short private browser caching only for safe projections; deduplicate in-flight reads.
- Do not add polling without backoff, visibility handling and single-flight protection.
- Never fabricate metrics, reports, approvals, readiness or success states.
- Never accept browser-supplied roles or privilege escalation.
- Do not expose unrestricted MCP tools. Keep the read-only allowlist until safe action workflows exist.
- Use semantic accessible HTML, responsive layout, reduced-motion support and canonical SVG.
- Keep the dashboard and MCP repositories separate; update integration contract and handover when endpoints change.

- Never log Access assertions, bearer tokens, private-memory values or executive report bodies. Keep invocation logs, persistent logs and traces disabled; keep query-string redaction enabled.
