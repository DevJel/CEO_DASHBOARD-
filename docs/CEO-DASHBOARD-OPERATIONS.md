# CEO Dashboard — Operations and Module Delivery Plan

## Deployment topology

- Repository: `DevJel/CEO_DASHBOARD-`
- Worker: `ceo-dashboard`
- Account: IM THE CEO MCP (`c4fb0f1a45448747477cfc2749ab22ab`)
- Backend repository: `DevJel/IM_THE_CEO_MCP`
- Backend database: isolated `ceo-dashboard` Turso database in Sydney; do not reuse LeadMASTER.
- Dashboard is a stateless client. CEO records remain in MCP and its database.

## Environment configuration

The dashboard Worker currently expects:
- `MCP_URL`: HTTPS Streamable HTTP endpoint.
- `MCP_TOKEN`: dedicated least-privilege dashboard token.
- `ACCESS_TEAM_DOMAIN`: Cloudflare Access team domain.
- `ACCESS_AUD`: dashboard Access application AUD.
- `CEO_EMAILS`: optional comma-separated CEO identity allowlist.

The Cloudflare Secrets Store entries `CEO_MCP_URL` and `CEO_MCP_CLIENT_TOKEN` were created with placeholder values. They are not usable credentials yet and are not automatically bound to this Worker. Complete the MCP HTTP deployment, set the real endpoint/token values, bind them to the dashboard Worker using the supported Secrets Store integration, and test retrieval without logging the values.

## Release gates

1. Review source and dependency changes.
2. Run `npm ci`, `npm run typecheck`, and Wrangler dry-run.
3. Run unit tests for Access JWT validation, route allowlists, resource parsing, MCP errors and tool restrictions.
4. Run auth integration tests with valid, expired, wrong-audience, wrong-issuer, tampered and non-CEO JWTs.
5. Deploy MCP HTTP transport and issue dashboard-specific client token.
6. Configure Access path protection and Worker secret bindings.
7. Deploy dashboard to a non-production route first.
8. Verify real MCP resource reads and each module's live/unavailable state.
9. Verify GM + WQC same-version/same-hash gate and all alternate read surfaces.
10. Promote to production only after end-to-end evidence.

## Delivery order

### Foundation
- Branded login landing, Access-protected session, responsive app shell.
- Access validation, secure MCP client, resource/tool discovery.
- Health and diagnostics without exposing secret values.

### Executive visibility
- Overview, organization chart, report standards, approval matrix, compliance calendar.
- Data freshness, source provenance, safe pagination and failure handling.

### Governance workflows
- Inbox, report records and dual-review gate, decisions, approvals, directives, audit.
- Every consequential action must be previewed, confirmed, authorized, idempotent and audited.

### Strategic operations
- Strategy/OKRs, projects, risks/incidents, notifications, agenda/calendar.

### CEO intelligence
- CEO AI/Command with scoped tools and traceability.
- CEO-private memory and DIOLE with isolation and approved-learning-only policy.

## Current truth

The dashboard branch has a complete module map and initial read-only API bridge, but the current MCP server is stdio-only and the dashboard is not deployed. Feature pages that lack backend APIs must remain explicit unavailable states. The login landing and session route require the matching Cloudflare Access path policy before they provide a complete sign-in journey.
