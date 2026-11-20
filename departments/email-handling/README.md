# Operava Global — Enterprise Email Handling

**Owner:** Operava Global — CEO Dashboard Department Policy Registry  
**Policy version:** 1.0.0  
**Effective status:** Controlled policy baseline; operational integrations are not enabled by this folder alone.

This is a CEO Dashboard-owned department module. It is deliberately independent of `DevJel/IM_THE_CEO_MCP`: it does not call MCP resources or tools, reuse MCP credentials, or write to MCP databases. It follows the same governance principles—least privilege, role separation, review-before-release, immutable audit expectations, explicit approval gates and no fabricated approvals.

## Scope

- Centralized inbound email triage and department routing.
- Department identity and branding standards.
- Human-reviewed response drafting and outbound approval.
- SLA tracking and escalation rules.
- Employment-verification authorization and disclosure controls.
- Document authenticity and integrity review.
- Policy versioning, audit requirements and operational readiness.

The Email Handling Team (EHT) is an internal operational function and must never appear as the sender identity to external recipients. External communication uses only the relevant official department alias.

## Source layout

- `../../src/departments/email-handling/policy.ts` — deterministic policy constants and validation functions.
- `POLICY.md` — complete enterprise policy.
- `WORKFLOWS.md` — inbound/outbound and employment verification workflows.
- `API-CONTRACT.md` — proposed CEO Dashboard-local API contract.
- `DATA-MODEL.sql` — proposed isolated storage schema; not yet applied to a database.
- `TEMPLATES.md` — approved response and signature templates.
- `SECURITY-AND-PRIVACY.md` — access, privacy, retention and audit controls.
- `IMPLEMENTATION-STATUS.md` — what is implemented versus what still requires infrastructure.

## Important operating boundary

The TypeScript policy engine is deterministic and does not itself receive, send, classify with an LLM, store or delete email. The CEO Dashboard can expose the policy and evaluate structured control evidence. Actual Gmail/SES ingestion, outbound delivery, queues, durable case storage, attachment scanning, consent repository integration and SLA scheduler require separately configured services and explicit authorization.

AI document analysis is an indicator only. It must not be represented as proof of fabrication. Uncertain results go to manual review; a failed integrity check or established authenticity failure may be rejected under the policy with an auditable reason.

## Policy changes

Policy changes require a versioned change proposal, Compliance review, HR approval where employment information is affected, and CEO/authorized policy-owner approval. The dashboard must record the policy version used for every decision. No user-provided role or browser claim can grant policy authority.
