# CEO Dashboard Email Handling API Contract

**Service boundary:** policy endpoints remain on the CEO Dashboard Worker. The separate `CEO_DASHBOARD_EMAILHANDLERS_WORKER` handles test-domain ingress and calls the restricted `CEO_MCP` department-context endpoint when its dedicated integration credential is configured. The email Worker cannot access CEO private memory.

All routes are behind the existing Cloudflare Access JWT verification and CEO allowlist. Department-level actions must later use explicit server-side authorization scopes; CEO dashboard access alone must not be treated as permission to view all employee records.

## Implemented policy endpoints

### GET /api/email-policy

Returns policy version, department aliases, priority/SLA targets, allowed and prohibited employment-verification field names, and the current policy metadata. No email content or employee record is returned.

### POST /api/email-policy/assess-inbound

Accepts a department key, priority and boolean risk indicators. Returns the official department identity, first-response SLA target and escalation reasons. It does not ingest a message, persist a case, send email or determine final legal/compliance disposition.

### POST /api/email-policy/evaluate

Accepts a structured employment-verification control assessment and returns one of APPROVED, REJECTED or MANUAL_REVIEW. It does not persist the case, issue an approval credential, retrieve employee data or send a message.

Request body (maximum 8 KB):

```json
{
  "requesterIdentityVerified": true,
  "purposeVerified": true,
  "employeeConsentValid": true,
  "legallyRequired": false,
  "authenticity": "verified",
  "integrity": "clear",
  "hrApproval": true,
  "complianceApproval": true,
  "requestedFields": ["employee_name", "employment_start_date", "employment_status"]
}
```

A client cannot set an authenticated reviewer identity or claim a role. The current endpoint is a policy decision aid only. Production release of an actual verification requires persisted, independently authenticated approval evidence.

## Planned case-management endpoints (not implemented)

- POST /api/email-cases — create inbound case.
- GET /api/email-cases/:id — retrieve a case under department scope.
- POST /api/email-cases/:id/assign — assign department owner.
- POST /api/email-cases/:id/approve — record reviewer approval with case version and content hash.
- POST /api/email-cases/:id/send — send approved response through configured provider with idempotency key.
- POST /api/email-cases/:id/escalate — record escalation.
- POST /api/email-cases/:id/close — close with resolution code.

These endpoints must not be exposed until authentication scopes, persistence, concurrency controls, idempotency, audit integrity, retention, provider integration and negative authorization tests are implemented.

## Error semantics

- 400: malformed or invalid policy input.
- 401/403: authentication or authorization failure.
- 413: request body exceeds limit.
- 429: rate limit.
- 500/503: unavailable policy or storage dependency.

All responses containing case or employee information must use `Cache-Control: private, no-store`. Never echo raw email content, attachment content, credentials or identity-document data in errors.
