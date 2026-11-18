# CEO Dashboard — Security and Access Runbook

## Trust boundaries

1. Browser: untrusted presentation layer. Never receives MCP bearer token, Turso credentials, PayMongo secrets, admin secrets or signing material.
2. Dashboard Worker: Access JWT enforcement, allowlisted MCP client and response shaping. No direct MCP database access.
3. CEO MCP: authoritative identity scopes, policies, memory, organizational state, governance, review gates and audit.
4. Data store: accessed only by the MCP backend using its own dedicated database credentials.

## Cloudflare Access

Create a self-hosted application for the CEO Dashboard hostname. The intended path design is:
- `/session`: require CEO identity and MFA.
- `/api/*`: require CEO identity and MFA.
- `/`: public branded login landing only; it contains no private information.

If the Access application cannot express path-level coverage in the intended way, use a separate public landing hostname and keep the application hostname fully protected. Do not allow unauthenticated API access.

The Worker validates the signed `cf-access-jwt-assertion` header. It does not trust a user-supplied email header or query parameter. Configure `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` and `CEO_EMAILS` on the Worker as protected configuration. Rotate Access application AUD only with coordinated Worker configuration updates.

## Secret inventory and intended ownership

The account Secrets Store contains the CEO project entries. Keep values write-only and use Workers bindings:
- `CEO_MCP_URL`: future MCP endpoint URL, currently a placeholder until the HTTP endpoint is deployed.
- `CEO_MCP_CLIENT_TOKEN`: future dedicated dashboard client token, currently a placeholder until issued.
- `TURSO_DATABASE_URL` and `TURSO_DATABASE_TOKEN`: MCP backend database only; verify they target the isolated CEO database before use.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT`: admin authentication backend only; do not put in browser code.
- `PAYMONGO_LIVE_PUBLIC_KEY`, `PAYMONGO_LIVE_SECRET_KEY`, `PAYMONGO_WEBHOOK_ENDPOINT`, `PAYMONGO_WEBHOOK_SECRET`: payment service only; never available to general AI tools or the browser.

Secret Store metadata status is not proof that a placeholder has been replaced, that a secret is bound to a Worker, or that a runtime can retrieve it. Verify the consuming Worker binding and runtime access without logging values.

## MCP token design

Issue a unique token for the dashboard client with minimum read permissions needed. It must not be the MCP admin token. Keep write/approval/financial/secret-management permissions disabled until specific CEO-approved workflows are designed and tested. Token rotation must support overlapping validity, consumer update, successful verification and old-token revocation.

## Report review gate

The MCP backend must compute or preserve an immutable report content hash and version. GM and WQC approvals must both reference that exact hash and version. Any edit creates a new version and invalidates prior approvals. Every read/export/notification path must call the same authoritative gate. A dashboard-only badge is not an enforcement control.

## Incident response

- Revoke the affected dashboard client token at the MCP issuer.
- Disable or narrow the Cloudflare Access policy if identity compromise is suspected.
- Preserve audit and deployment evidence.
- Rotate only the affected credential; do not reuse LeadMASTER or unrelated project credentials.
- Confirm no secret values were emitted in logs, browser responses, source control or CI artifacts.
- Restore service only after a verified credential, Access policy and MCP authorization test.

## Production readiness evidence

Record the deployed Worker version, Access application path policy, secret binding names (not values), MCP HTTP endpoint health, client-token scope, passing auth tests, report gate tests, and end-to-end evidence. A successful typecheck or dry-run alone is not production readiness.
