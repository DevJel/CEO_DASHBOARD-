# Email Handler API

Base path: the deployed `CEO_DASHBOARD_EMAILHANDLERS_WORKER` Worker. All review endpoints require a valid Cloudflare Access JWT and a server-side reviewer role mapping. Browser-supplied roles are ignored.

## Read endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/healthz` | Non-sensitive process health |
| GET | `/readyz` | Dependency readiness; never returns secrets |
| GET | `/api/review-queue` | Department-scoped review queue |
| GET | `/api/cases/{id}` | Authorized case, AI evaluation, draft and approvals |
| GET | `/api/ai-playground` | AI evaluation capability and guardrails |
| GET | `/api/dead-letters` | GM/CEO-only failed-processing and delivery reconciliation queue |

## Action endpoints

| Method | Path | Body | Purpose |
|---|---|---|---|
| POST | `/api/ai-playground/evaluate` | `{subject, bodyText, category, priority}` | Evaluate supplied text only; no persistence or actions |
| POST | `/api/cases/{id}/ai-evaluate` | Empty JSON | Queue a controlled re-evaluation |
| POST | `/api/cases/{id}/draft` | `{draft}` | GM/Auditor/CEO updates draft; old approvals no longer match |
| POST | `/api/cases/{id}/approve` | `{approvalType, decision, notes}` | Record hash-bound human decision |
| POST | `/api/cases/{id}/gm-unavailable` | `{reason}` | Escalate to CEO Dashboard |
| POST | `/api/cases/{id}/verify-contact` | `{level, validDays}` | Record verified sender identity for reuse |
| POST | `/api/cases/{id}/verify-evidence` | `{evidenceType, verificationStatus, evidenceReference, notes}` | Record consent, authority, purpose and document review evidence without storing the document itself |

## Authentication and authorization

- The email handler validates the Access JWT signature against the Access JWKS, issuer, audience, expiry and verified identity.
- `EMAIL_REVIEWER_MAP` is a Secrets Store JSON map of verified email addresses to roles. Supported roles: `gm`, `auditor`, `ceo`, `hr`, `compliance`, `finance`, `sales`, `support`, `marketing`, `operations`, `engineering`, `legal`, `analytics`.
- GM, Auditor and CEO can see the full review queue. Department reviewers see only cases assigned to their department.
- The API rejects an action if the caller's authenticated role does not match the approval type.
- CEO approval is accepted only for a case in `awaiting_ceo_approval`.
- Either GM or Auditor approval satisfies the executive reviewer gate for ordinary replies. Mandatory HR/Compliance/Finance approvals remain in force for sensitive categories. CEO approval is accepted only for escalated cases.
- Employment verification still requires HR and Compliance approval, even after CEO escalation.

## Approval values

- `approvalType`: `gm`, `auditor`, `ceo`, `hr`, `compliance`, `finance`, `sales`, or `support`.
- `decision`: `approved`, `rejected`, or `needs_changes`.
- All approvals are attached to the exact response SHA-256. Either GM or Auditor may satisfy the executive approval gate; editing the draft resets all prior approvals. An edited draft must be approved again. Employment verification additionally requires verified requester authority, purpose, employee consent or a verified legal basis, and document authenticity/integrity outcomes (or explicit not-applicable findings). Applicant-status replies require a verified sender identity.

## Error behavior

- 401: Access token missing, invalid or expired.
- 403: role missing or case outside department scope.
- 404: case not found.
- 409: case state or draft integrity prevents the requested action.
- 503: reviewer role directory or required integration is not configured.
- 5xx dependency failures are fail-closed; no outbound email is sent.
