# CEO_DASHBOARD_EMAILHANDLERS_WORKER

Dedicated Operava email intake, triage, AI evaluation, departmental coordination and human approval service.

- Logical service identifier: `CEO_DASHBOARD_EMAILHANDLERS_WORKER`
- Cloudflare Worker slug: `ceo-dashboard-emailhandlers-worker`
- Test recipient: `hello@testing.operavaglobal.com`
- Test-only routing; root-domain catch-all remains unchanged.
- D1 case store, R2 text-only quarantine, Queue delay and dead-letter handling.
- Workers AI evaluation playground; model output is advisory and draft-only.
- CEO_MCP provides department operating context only; no CEO private memory access.
- General Manager is the first approval authority. GM-unavailable or 30-minute timeout escalates to CEO Dashboard.
- Employment verification requires HR + Compliance + GM/CEO approvals and separate consent/authority checks.
- Each message receives an independent 8–18 minute minimum response gate.
- Outbound responses use the existing Operava AWS SES SMTP host, port, region, username and password from Secrets Store, with department-specific From identities.

## Current process

1. OTP/security messages are forwarded to the restricted OTP mailbox before storage, AI, MCP or ordinary queue processing.
2. Unsubscribe messages are suppressed using a one-way sender hash; message content is discarded.
3. Irrelevant marketing and high-confidence spam are rejected without content retention.
4. Business email is routed to the responsible departments and recorded as an idempotent case.
5. Unscanned attachment bytes are not stored; only safe message text and attachment-presence metadata are retained.
6. Each case is delayed independently by 8–18 minutes before AI evaluation begins.
7. The Worker obtains limited department context from CEO_MCP, redacts identifiers, and runs AI evaluation.
8. AI produces a summary, risk flags, missing checks, next-step recommendation and draft only.
9. GM and any required department reviewers approve the exact draft hash. If GM cannot handle it, the case escalates to CEO review.
10. AWS SES sends only after all approvals and the minimum delay gate are satisfied.

## Folder layout

```text
workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/
├── src/
│   ├── index.js             # Email intake, queue consumer, review API and SES delivery
│   ├── ai-review.js         # Redacted AI evaluation; no tools or actions
│   └── reviewer-auth.js     # Cloudflare Access JWT and role validation
├── migrations/
│   ├── 0001_initial.sql
│   ├── 0002_ai_gm_ceo_review.sql
│   ├── 0003_verified_contact_reuse.sql
│   └── 0004_employment_verification_evidence.sql
├── docs/
│   ├── PROCESS-FLOW.md      # Mermaid architecture and department workflow
│   ├── API.md               # API and reviewer permissions
│   ├── SECURITY.md           # Privacy and data protection
│   └── OPERATIONS.md         # Deployment and test runbook
├── wrangler.jsonc
└── README.md
```

## Read the complete documentation

- [Process flow and Mermaid diagrams](docs/PROCESS-FLOW.md)
- [API contracts and review roles](docs/API.md)
- [Security and privacy controls](docs/SECURITY.md)
- [Deployment and operations](docs/OPERATIONS.md)

## Important release gates

The test Worker is deployed with D1/R2/Queue/AI and existing Operava SES SMTP bindings. The queue consumer and five-minute GM escalation schedule are configured. Human review is fail-closed until the Access team domain/audience and GM/CEO role directory are configured. The role directory is currently empty. A separate HMAC pepper secret is also required before production use. Employment verification also requires reference-based evidence for requester authority, purpose, consent or legal basis, and document authenticity/integrity. OTP forwarding remains disabled until the approved restricted mailbox is supplied. CEO_MCP department context remains held until the same high-entropy service token is configured in both Cloudflare accounts; the MCP integration endpoint source is documented in the separate MCP repository, but its live deployment is not yet verified in this session. Do not send OTPs to the test address before its forwarding mailbox is active.

The current Worker has no authority to send a reply until a valid GM/CEO decision and any category-specific approvals are recorded. No AI-only decision or send is permitted.
