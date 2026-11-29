# CEO Dashboard — Production Release Checklist

**Release status: BLOCKED until P0 gates are verified in the target Cloudflare account.**

## Target boundary

The CEO Dashboard Worker must be deployed in Cloudflare account `c4fb0f1a45448747477cfc2749ab22ab` (IM THE CEO MCP). The dashboard is an interface only; all authorization, business rules, approval checks and tool permissions remain enforced by IM_THE_CEO_MCP.

## Findings from configuration review (2026-11-29)

- The root `wrangler.jsonc` declares the target account ID correctly.
- Its `MCP_URL` binding maps to the Secret Store secret `CEO_MCP_URL`; this mapping is intentional and is not a name mismatch.
- Its `MCP_TOKEN` binding maps to `CEO_DASHBOARD_CLIENT_TOKEN`.
- The designated account's Secret Store inventory did not contain `EMAIL_REVIEW_PROXY_TOKEN`, although the Dashboard Wrangler config references it.
- The designated account had an Access application for `ceo-dashboard.imtheceomcp.workers.dev` with an allow policy for the entire `operavaglobal.com` email domain. This is not an exclusive CEO identity policy.
- The Dashboard Worker was not present in the designated account's Worker inventory at review time.
- The configured Turso database exists, but runtime token authentication has not been verified.

## P0 release gates

- [ ] Deploy Dashboard Worker from this repository to the designated account only.
- [ ] Confirm deployment name, version, route, static assets and health/readiness endpoints.
- [ ] Restrict Cloudflare Access to the exact CEO identity/group and enforce MFA.
- [ ] Verify Access denies non-CEO Operava users, anonymous users and users lacking required MFA.
- [ ] Confirm `CEO_MCP_URL` resolves to the canonical MCP endpoint and is HTTPS.
- [ ] Confirm `CEO_DASHBOARD_CLIENT_TOKEN` is a distinct least-privilege credential, not the CEO master token.
- [ ] Provision `EMAIL_REVIEW_PROXY_TOKEN` in the target account only if the deployed Dashboard uses it; use a unique random secret, scoped consumer, rotation and revocation procedure.
- [ ] Validate Turso connectivity with a read-only health query from the deployed runtime.
- [ ] Ensure all privileged actions are re-authorized by MCP; never trust browser-supplied role, actor, approval or department fields.
- [ ] Verify CSRF protection for cookie-authenticated mutations, strict origin checks, secure/HttpOnly/SameSite cookies and no tokens in URLs/local storage.
- [ ] Verify CSP, security headers, input validation, output encoding, rate limiting and request-size limits.
- [ ] Confirm audit correlation IDs and redaction of email bodies, credentials, OTPs and private memory from logs.

## Dashboard capability acceptance

- [ ] Executive overview shows source timestamp and stale-data indicator.
- [ ] Department overview shows status, owner, authorized agents and tool scopes.
- [ ] Automation queue supports inspect, approve/reject, cancel and replay only where authorized.
- [ ] Approval detail displays the exact immutable action summary/hash and expiry.
- [ ] CEO approval is an explicit authenticated action and cannot be performed by GM/WQC.
- [ ] WQC and GM reviews are independently recorded and visible.
- [ ] Failed, retrying and dead-letter jobs are distinguishable.
- [ ] Audit timeline is read-only and links to correlated execution evidence.
- [ ] All mutations are idempotent and display server-confirmed outcomes only.
- [ ] Accessible responsive layout, keyboard navigation and clear error states.

## Smoke and negative tests

1. CEO signs in with MFA and can view permitted executive data.
2. Non-CEO Operava user is denied at Access, not merely hidden in the UI.
3. Dashboard client credential can call only its allowlisted MCP tools.
4. Browser cannot supply `role=CEO`, `approved=true` or another actor ID to bypass policy.
5. GM and WQC credentials cannot invoke CEO approval endpoints.
6. Expired approval and altered action hash are rejected.
7. MCP/Turso outage displays a truthful unavailable state and never displays cached data as live.
8. Duplicate mutation does not create duplicate approval or execution.
9. Logs and browser network traces contain no secret values or OTP content.

## Deployment record

Record the commit SHA, Worker version ID, deployment timestamp, Access policy export, binding names (not secret values), Turso health result, smoke-test run, negative-test evidence, screenshots and rollback reference.

**Do not mark the dashboard production-ready until all P0 items and all security negative tests pass.**
