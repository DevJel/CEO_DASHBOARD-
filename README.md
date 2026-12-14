# CEO Command — Executive Center

> **Flagship engineering case study:** [CEO Command — Building a Governed AI-Native Operating Platform](CEO%20Command%20-%20Engineering%20Case%20Study.md). This is the primary technical case study for the product, covering architecture, MCP governance, role boundaries, report review, email workflows, data, security, evaluation, failure handling, production status and next steps.
>
> **Architecture & release map:** see [REPOSITORY-ARCHITECTURE-AND-RELEASE-STATUS.md](docs/REPOSITORY-ARCHITECTURE-AND-RELEASE-STATUS.md) for folder ownership, canonical service boundaries, agent flow and verified release blockers.

**Repository:** \`DevJel/CEO_DASHBOARD-\`  
**Backend:** [\`DevJel/IM_THE_CEO_MCP\`](https://github.com/DevJel/IM_THE_CEO_MCP)  
**Email service:** [\`DevJel/IM_THE_CEO_MCP/email-handler/\`](https://github.com/DevJel/IM_THE_CEO_MCP/tree/main/email-handler)  
**Product status:** source and UI implemented in part; live Dashboard Worker is not deployed. See [Live deployment status](#live-deployment-status).

CEO Command is a private executive workspace for reviewing verified organizational information, reports, governance, decisions, department routing, email-review cases and CEO-private records. The Dashboard is a presentation/client layer. The MCP owns authoritative executive data, permissions, report-review integrity, private memory and audit history.

> **Truth rule:** a navigation item or documented feature is not proof of a working backend. The UI must show unavailable/incomplete integrations honestly and must never fabricate data, approvals, readiness, delivery or action success.

---

## Contents

- [Flagship engineering case study](CEO%20Command%20-%20Engineering%20Case%20Study.md)
- [Architecture](#architecture)
- [Cloudflare account placement](#cloudflare-account-placement)
- [Dashboard features](#dashboard-features)
- [MCP backend](#mcp-backend)
- [Email Review and Email Handling](#email-review-and-email-handling)
- [Security and privacy](#security-and-privacy)
- [API reference](#api-reference)
- [Data governance](#data-governance)
- [Local development and tests](#local-development-and-tests)
- [Screenshots](#screenshots)
- [Live deployment status](#live-deployment-status)
- [Production release checklist](#production-release-checklist)
- [Repository documentation](#repository-documentation)

## Architecture

### Intended service architecture

\`\`\`mermaid
flowchart TB
    CEO["CEO browser"]
    ACCESS["Cloudflare Access\\nIdentity + MFA policy"]
    DASH["CEO Dashboard Worker\\nceo-dashboard"]
    AUTH["Dashboard security layer\\nJWT verification + ADMIN_EMAIL"]
    MCP["IM THE CEO MCP Worker\\nim-the-ceo-mcp"]
    AUTHZ["MCP authentication\\nservice identity + role scope"]
    DB[("Turso executive database\\nSydney region")]
    EMAIL["IM THE CEO Email Handler Worker\\nim-the-ceo-email-handler"]
    ROUTE["Independent inbound provider webhook\\nCEO-owned mailbox/domain"]
    Q["Cloudflare Queue + DLQ"]
    AI["Workers AI\\nredacted evaluation only"]
    R2[("R2 quarantine / documents")]
    SES["CEO-owned outbound email provider"]
    CEO --> ACCESS --> DASH --> AUTH --> MCP --> AUTHZ --> DB
    ROUTE --> EMAIL
    EMAIL --> Q
    Q --> AI
    EMAIL --> R2
    EMAIL --> MCP
    EMAIL --> SES
    DASH -. "authenticated review proxy" .-> EMAIL
\`\`\`

### Report review and publication gate

\`\`\`mermaid
flowchart TD
    SUBMIT["Report submitted with immutable version + SHA-256 hash"]
    GM["General Manager review"]
    WQC["Work Quality Checker review"]
    MATCH{"Both approve same report ID, version and hash?"}
    RELEASE["MCP marks report approved and exposes it to CEO views"]
    HOLD["Keep pending / rejected / changes requested"]
    SUBMIT --> GM
    SUBMIT --> WQC
    GM --> MATCH
    WQC --> MATCH
    MATCH -->|Yes| RELEASE
    MATCH -->|No / missing / mismatch| HOLD
\`\`\`

### Email intake, AI review and controlled reply

\`\`\`mermaid
flowchart TD
    IN["Email Routing: test inbox"]
    FILTER{"OTP, unsubscribe, spam or business email?"}
    OTP["Forward OTP/security message to restricted destination"]
    DROP["Suppress/reject without ordinary case retention"]
    CASE["Create idempotent case + ticket"]
    ACK["Send branded acknowledgement"]
    QUEUE["Queue department routing and AI evaluation"]
    MCPCTX["Request least-privilege department context from CEO MCP"]
    AI["Workers AI: summarize, assess risk, draft only"]
    HUMAN["GM or Auditor review"]
    DEPT{"Sensitive-category approvals required?"}
    DEPTAPP["Obtain mandatory HR / Compliance / Finance checks"]
    TIMER["Wait until both timing gates pass"]
    SEND["Send approved substantive reply through SES"]
    ESC["Escalate to CEO / hold for human action"]
    IN --> FILTER
    FILTER -->|OTP/security| OTP
    FILTER -->|Unsubscribe / spam| DROP
    FILTER -->|Business| CASE --> ACK --> QUEUE --> MCPCTX --> AI --> HUMAN
    HUMAN -->|Unavailable / overdue / high risk| ESC
    HUMAN -->|Approved| DEPT
    DEPT -->|Yes| DEPTAPP --> TIMER
    DEPT -->|No| TIMER
    TIMER --> SEND
\`\`\`

**Important boundary:** these diagrams describe intended design and code-level workflow. They do not claim every connection is currently deployed or passing. The live deployment section records verified gaps.

## Cloudflare account placement

| Service | Cloudflare account | Account ID | Role |
|---|---|---|---|
| CEO Dashboard Worker (target) | IM THE CEO MCP | \`c4fb0f1a45448747477cfc2749ab22ab\` | Private executive UI/API |
| MCP Core Worker | IM THE CEO MCP | \`c4fb0f1a45448747477cfc2749ab22ab\` | Authoritative governance and data API |
| MCP Bridge Worker | IM THE CEO MCP | \`c4fb0f1a45448747477cfc2749ab22ab\` | Service-bound bridge to MCP Core |
| CEO Email Handler Worker | IM THE CEO MCP | \`c4fb0f1a45448747477cfc2749ab22ab\` | Independent CEO email intake and review service |

The CEO Email Handler is deployed independently in the IM THE CEO MCP account and maintained in the IM_THE_CEO_MCP repository. It has its own Turso database, queues, R2 buckets, KV namespace and account-scoped secrets. The legacy Operava handler source under workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER is not the CEO handler and is not a runtime dependency. Do not deploy it as part of this CEO release.

### Account-scoped credentials

Secrets are write-only and must be provisioned in the appropriate account's Cloudflare Secrets Store. Never commit secret values to GitHub, Wrangler variables, browser code, logs, issues or chat.

| Runtime binding | Secret name | Purpose |
|---|---|---|
| Dashboard \`MCP_URL\` | \`CEO_MCP_URL\` | Approved HTTPS MCP endpoint |
| Dashboard \`MCP_TOKEN\` | \`CEO_DASHBOARD_CLIENT_TOKEN\` | Least-privileged Dashboard identity |
| Dashboard \`ADMIN_EMAIL\` | \`ADMIN_EMAIL\` | Exact CEO email allowlist |
| MCP \`EMAIL_HANDLER_TOKEN\` | \`EMAIL_HANDLER_TOKEN\` | Restricted Email Handler identity |
| Email Handler \`MCP_TOKEN\` | \`MCP_TOKEN\` | Restricted outbound MCP credential; parity must be tested |
| Email Handler SMTP bindings | \`SES_SMTP_HOST\`, \`SES_SMTP_PORT\`, \`SES_SMTP_REGION\`, \`SES_SMTP_USERNAME\`, \`SES_SMTP_PASSWORD\` | AWS SES SMTP delivery |

The intended Dashboard MCP URL is:

\`https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp\`

The Dashboard source pins the HTTPS host and \`/mcp\` path. The browser never receives MCP or database credentials.

## Dashboard features

The source UI defines the following 20 navigation modules. Availability is stated separately from the existence of the screen.

| # | Module | Current source capability | Backend / action state |
|---:|---|---|---|
| 1 | Overview | Executive KPI cards, approved reports, inbox, decisions, projects, risks, unread notifications and agenda | MCP-backed read projection; live connection depends on Dashboard deployment and MCP readiness |
| 2 | Executive Inbox | Displays the executive inbox projection | Read-only; triage/assign/archive actions are not enabled |
| 3 | Email Review | Review queue, AI summary/risk, case detail, draft review, GM/Auditor/department approvals, CEO escalation, AI Playground status | Dedicated Email Handler API required; live proxy/auth and reviewer setup are release gates |
| 4 | Departments | Canonical CEO-only department directory | Read-only; no private department memory aggregation |
| 5 | Email Handling | Department aliases, first-response SLAs, inbound risk assessment, employment-verification policy checks, sales/privacy/escalation guardrails | Local policy engine; assessment is not email ingestion or approval |
| 6 | Documents | Approved report list, print/Save as PDF and generated PDF/Word/HTML slide exports | Approved report source only; no unreviewed reports |
| 7 | Reports & Intelligence | Approved and pending report metadata | Read-only; approval integrity is enforced by MCP |
| 8 | Decisions | Displays decision projection when returned by overview | Read-only; decision lifecycle API is not exposed |
| 9 | Approvals | Pending report review metadata | Read-only; does not approve/reject reports |
| 10 | Strategy & Goals | Displays goal/OKR projection when returned by overview | Read-only; dedicated strategy API not exposed |
| 11 | Projects & Initiatives | Displays project projection when returned by overview | Read-only; project lifecycle API not exposed |
| 12 | Risks & Issues | Displays open-risk projection when returned by overview | Read-only; risk/incident action API not exposed |
| 13 | CEO AI / Command | Executive assistance information and tool discovery | No conversational command or arbitrary tool execution endpoint |
| 14 | Organizational Learning / DIOLE | Approved lessons | Read-only; no autonomous policy/prompt changes |
| 15 | Directives | CEO-only directive metadata | Read-only; create/dispatch/edit disabled |
| 16 | Audit & Governance | CEO-only append-only audit records | Read-only |
| 17 | Notifications & Follow-up | Unread notification projection | Read-only; preferences/acknowledgement API not exposed |
| 18 | CEO Private Memory | CEO-only private records, loaded only when opened | Private read; excluded from overview; no-store response |
| 19 | Agenda & Calendar | Agenda/compliance calendar projection | Read-only; personal calendar integration not connected |
| 20 | Settings & Security | Service readiness, MCP connection status and security information | Access-authenticated diagnostics; actual account configuration remains outside the UI |

### Shared UI behavior

- Premium graphite/charcoal interface with orange accent and white/gray text.
- Responsive desktop sidebar and compact mobile navigation.
- Connection status indicator and manual refresh.
- Loading skeletons, explicit unavailable/error states and retry behavior.
- Five-second in-memory API response cache for eligible reads; private CEO memory bypasses caching.
- Safe text escaping for dynamic content.
- Print-specific styling for report exports.
- Reduced-motion support.
- No localStorage, IndexedDB, Cache API or service-worker persistence for executive data.

### Deliberately disabled actions

The Dashboard must not simulate or locally invent successful writes. These actions remain unavailable until the MCP supplies server-side authorization, preview, explicit confirmation, idempotency, atomic audit and negative/bypass tests:

- Issue, dispatch, edit or close executive directives.
- Approve/reject CEO decisions or general approval requests.
- Change strategic goals, project state, risk records, inbox assignments or agenda.
- Send external email or messages from the general Dashboard.
- Change user roles, policy, secrets, integrations or Access configuration.
- Execute arbitrary MCP tools or unrestricted CEO AI commands.

## MCP backend

### Responsibilities

The MCP is the authoritative service for:

- CEO dashboard data projection and executive records.
- Role-derived access control and service identity.
- Department directory and reporting structure.
- CEO-private memory.
- Approved and pending report metadata and review evidence.
- DIOLE/organizational learning approvals.
- Executive directives metadata.
- Audit history.
- Restricted Email Handler department context.
- Report version/hash integrity and idempotent write operations.

### Cloudflare HTTP MCP resources

| Resource URI | Access / purpose |
|---|---|
| \`mcp://ceo/dashboard\` | CEO-only bounded executive overview |
| \`mcp://ceo/private-memory\` | CEO-only private memory; never part of department context |
| \`mcp://reports/approved\` | Reports approved by GM and WQC for the same version/hash |
| \`mcp://reports/pending\` | Pending report metadata |
| \`mcp://learning/approved\` | Approved organizational lessons |
| \`mcp://audit/recent\` | CEO-only recent audit events |
| \`mcp://organization/departments\` | CEO-only canonical department keys |
| \`mcp://directives/recent\` | CEO-only directive metadata |

### Cloudflare HTTP MCP tools

| Tool | Purpose |
|---|---|
| \`get_ceo_dashboard\` | Read the CEO-only executive dashboard projection |
| \`get_company_policy_stack\` | Read safe governance boundary summary; does not expose secrets, private memory or hidden prompts |
| \`check_approval_required\` | Read dual-review and consequential-action requirements |

Tool discovery is not a conversational AI agent. The Dashboard's CEO AI / Command page must not claim arbitrary tool execution is available.

### Authenticated HTTP endpoints

| Method and route | Purpose |
|---|---|
| \`GET /healthz\` | Worker liveness only |
| \`GET /readyz\` | Turso/database readiness |
| \`POST /mcp\` | Streamable HTTP JSON-RPC MCP transport |
| \`GET /v1/email/department-context\` | Restricted Email Handler department context |
| \`GET /v1/dashboard\` | CEO-only dashboard projection |
| \`GET /v1/reports\` | Approved or pending report list |
| \`GET /v1/reports/:id\` | Report detail and review evidence |
| \`POST /v1/reports\` | CEO report submission; idempotency required |
| \`POST /v1/reports/:id/reviews\` | GM/WQC role-bound review; same version/hash required |
| \`POST /v1/ceo/private-memory\` | CEO-only private memory creation |
| \`POST /v1/learning\` | CEO-authorized DIOLE lesson approval |

### MCP authentication and governance

- Dashboard uses a dedicated Dashboard service credential, not an MCP administrator token.
- Email Handler uses a separate restricted service identity.
- MCP derives roles from server-side credentials; it never trusts browser-supplied roles.
- Report approval requires distinct GM and WQC identities to approve the exact same immutable report version and SHA-256 content hash.
- Idempotency keys protect consequential write endpoints against duplicate requests.
- Private memory and audit resources have CEO-only checks.
- Department context returns minimum necessary department operating information and explicitly excludes CEO private memory.

**Separate transports:** the MCP repository also contains a Node.js stdio MCP server for local MCP clients. That stdio process is not the Cloudflare Dashboard HTTP endpoint. The deployed Cloudflare Worker has its own \`cloudflare/worker.js\` implementation and HTTP contract.

## Email Review and Email Handling

### Dashboard-side Email Review

The Email Review screen is designed to show:

- Cases awaiting human review.
- Sender, recipient, ticket, category, priority and case status.
- AI summary, risk assessment and recommended next step.
- Draft response and exact draft hash.
- Identity verification and department approval requirements.
- GM/Auditor executive approval controls.
- CEO escalation when required.
- AI Playground configuration and guardrails.
- Reply timing status.

AI is advisory only. It may summarize, identify missing information and draft a response; it cannot approve or send.

### Independent Email Handling policy centre

The Email Handling screen is a local Dashboard policy module, not the MCP. It provides:

- Department identities and official aliases.
- First-response SLA reference.
- Deterministic inbound routing/risk assessment.
- Legal, regulatory, privacy, reputation, fraud, executive and document-authenticity escalation indicators.
- Employment verification policy checks.
- Minimum-disclosure rules and prohibited fields.
- Sales/service communication guardrails.

The employment-verification assessment is a policy aid, not proof of identity, consent, legal authority or a release approval. Salary and other prohibited personal fields must not be disclosed.

### Dedicated IM THE CEO Email Handler

The CEO Email Handler is a separate Worker deployed in the IM THE CEO MCP Cloudflare account and maintained in the IM_THE_CEO_MCP repository at email-handler/. It does not depend on the Operava Cloudflare account, Operava Email Handler, Operava queues, Operava storage, Operava secrets or Operava GitHub repository.

The legacy source folder workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER in this repository is Operava-specific legacy code. It is not the CEO Email Handler and must not be deployed as part of this CEO system.

#### Dedicated CEO resources

- Worker: im-the-ceo-email-handler.
- Turso: im-the-ceo-email-handler in Sydney.
- Queue and DLQ: im-the-ceo-email-queue and im-the-ceo-email-dlq.
- R2: im-the-ceo-email-raw and im-the-ceo-email-documents.
- KV: im-the-ceo-email-alerts.
- Secrets: IM THE CEO MCP account's default_secrets_store.
- Dashboard proxy: the CEO Dashboard Worker calls the CEO Handler using the CEO-account EMAIL_REVIEW_PROXY_TOKEN and Cloudflare Access assertion.

#### Implemented service boundary

- Liveness and readiness endpoints are separated; readiness fails closed when credentials or database connectivity are missing.
- Authenticated normalized webhook intake is defined with bounded payload size and provider-message idempotency.
- Sender hashing and AES-256-GCM contact encryption are implemented in source.
- Raw message objects are written to the dedicated CEO R2 bucket.
- Case, receipt, event and department-assignment persistence targets the dedicated CEO Turso schema.
- CEO-only Access JWT verification and read-only review-queue, case-detail and overview endpoints are implemented.
- AI is advisory only. No automated substantive reply, approval or external action is enabled.
- GM, Auditor, WQC and sensitive-department reviewer actions remain fail-closed until their identities and role map are configured.

#### Current activation state

The Worker and isolated Cloudflare resources are deployed/provisioned, but the service is not production-ready. /readyz remains blocked until the database-scoped Turso token, ingress token, sender-hash pepper and contact-encryption key are installed. The queue consumer is intentionally not attached until persistence is ready. The IM THE CEO MCP account currently has no DNS zone, so an independent inbound provider webhook or CEO-owned mail domain must be configured; Operava Email Routing must not be used as a dependency. CEO-owned outbound SMTP credentials and sender-domain verification must also be validated before sending is enabled.

See the [independent CEO Email Handler source and operations guide](https://github.com/DevJel/IM_THE_CEO_MCP/tree/main/email-handler).

## Security and privacy

### Dashboard boundary

- Cloudflare Access is the edge identity gate.
- Dashboard Worker independently verifies the Access JWT signature, RS256 algorithm, issuer, audience, expiry, not-before and subject.
- Verified email must match server-side ADMIN_EMAIL.
- State-changing Dashboard API POST requests enforce same-origin Origin checks and a 32 KiB body limit.
- MCP endpoint is pinned to the approved HTTPS host/path.
- Redirects are rejected and outbound calls have timeouts.
- Credentials are retrieved server-side from Secrets Store; never exposed to browser JavaScript.
- Private responses use no-store; private memory bypasses normal read cache.
- Errors are sanitized; dynamic UI values are HTML-escaped.
- No client-side persistent storage for executive records.

### MCP boundary

- Dedicated identities for Dashboard, GM, WQC and Email Handler.
- Role and resource checks are enforced in MCP, not in browser UI.
- CEO private memory is not included in department context.
- Report publication fails closed unless both required reviewers approve the same report version/hash.
- Idempotency and audit are required for consequential writes.
- No automatic legal, employment, payment, contractual or high-risk decision.

### Email boundary

- AI cannot approve or send.
- Unscanned attachment bytes must not be passed to AI.
- Sender matching uses keyed HMAC; contact email storage uses AES-256-GCM in the Turso source implementation.
- Employment verification is restricted to approved minimal fields.
- SMTP ambiguity must be reconciled, not blindly retried.
- OTP/security messages bypass ordinary AI/case processing.
- Retention, malware scanning and SES bounce/complaint handling remain release gates.

### Current edge-policy warning

The last verified Cloudflare Access policy allowed the entire @operavaglobal.com domain and did not explicitly require MFA. Narrow this to the exact CEO identity and intended strong-authentication requirement before production. The Worker-level ADMIN_EMAIL check is additional defense, not a replacement for the edge policy.

## API reference

### CEO Dashboard Worker

| Method and route | Purpose |
|---|---|
| \`GET /healthz\` | Dashboard Worker liveness |
| \`GET /readyz\` | Downstream MCP/database readiness |
| \`GET /api/readiness\` | Access-authenticated readiness details |
| \`GET /api/overview\` | CEO-only executive overview |
| \`GET /api/resources\` | MCP resource discovery |
| \`GET /api/resource?uri=mcp://...\` | Strict allowlisted MCP resource read |
| \`GET /api/tools\` | MCP tool discovery |
| \`POST /api/tool\` | Fixed read-only MCP tool allowlist |
| \`GET /api/email-policy\` | Local email policy, aliases and SLAs |
| \`POST /api/email-policy/assess-inbound\` | Deterministic policy assessment |
| \`POST /api/email-policy/evaluate\` | Employment-verification policy assessment |
| \`/api/email-review/*\` | Email review proxy contract; production authentication/configuration must be verified before use |

All Dashboard /api/* endpoints require the Cloudflare Access assertion and exact CEO identity authorization. The email-review proxy requires the additional private server-to-server credential before production release.

## Data governance

| Data class | Authoritative owner | Rule |
|---|---|---|
| Executive records and reports | IM THE CEO MCP | Dashboard is read-through client |
| CEO private memory | IM THE CEO MCP | CEO-only; never shared to departments |
| Department operating context | Department source / MCP allowlist | Minimum necessary access |
| Report review evidence | MCP + Turso | Exact version and hash; GM + WQC |
| Email cases and approvals | Email Handler database | Isolated from CEO private memory |
| Raw email and generated documents | CEO R2 | Private access and retention controls |
| Email delivery | AWS SES | Only after human approval and timing gates |
| Audit events | MCP / Email Handler audit stores | Append-only operational evidence |

Do not merge the Email Handler case database with the CEO private-memory store or create an ungoverned duplicate of authoritative executive records.

## Local development and tests

Requirements: Node.js supported by the repository toolchain and npm.

\`\`\`bash
npm install --no-audit --no-fund
npm run typecheck
npm test
npx wrangler deploy --dry-run --outdir=dist
npm run dev
\`\`\`

The repository test command includes email policy/routing, AI review, Turso adapter, templates, MCP configuration, Worker binding configuration and security regression tests.

The root Wrangler config targets the **IM THE CEO MCP** account. The Email Handler has its own Wrangler config and must be deployed separately from the **Jelvan - Business - Operava** account only after its data migration and release gates pass.

Production deployment requires an explicit approved workflow. Never deploy as part of a documentation-only change.

## Screenshots

A genuine authenticated Dashboard screenshot has **not yet been captured**. On the latest live inventory, the ceo-dashboard Worker was absent from the IM THE CEO MCP account and its former public URL returned HTTP 404. A screenshot of a mock, source-code preview or unconnected local shell must not be labelled as the live Dashboard.

After deployment and successful CEO Access authentication:

1. Open the Dashboard as the authorized CEO.
2. Confirm the service status and live MCP-backed overview.
3. Capture the desktop Overview and representative module views.
4. Capture the responsive mobile navigation and overview.
5. Redact personal, employee, client and confidential case data.
6. Store approved images under docs/screenshots/ and link them here with capture date, environment and build/commit identifier.

Suggested screenshot set:

| File | View |
|---|---|
| docs/screenshots/ceo-dashboard-overview.png | Authenticated desktop overview |
| docs/screenshots/ceo-dashboard-email-review.png | Redacted email-review queue |
| docs/screenshots/ceo-dashboard-mobile.png | Responsive mobile view |

These are target filenames only; no screenshot files are being represented as existing.

## Live deployment status

**Last checked: 2026-12-01.** This status separates provisioned infrastructure from runtime readiness.

| Component | Verified state |
|---|---|
| MCP Core Worker | Deployed; prior /healthz HTTP 200 |
| MCP Core /readyz | Previously HTTP 503; Turso credential/connectivity remains a release gate |
| MCP Bridge Worker | Deployed in IM THE CEO MCP account |
| CEO Dashboard Worker | Not deployed yet; source and config exist in this repository |
| CEO Dashboard Access application | Existing app; access policy still needs exact CEO/GM/WQC identities and MFA/strong-auth verification |
| CEO Email Handler Worker | Deployed as im-the-ceo-email-handler in IM THE CEO MCP account |
| CEO Email Handler Cloudflare resources | Dedicated queue, DLQ, two R2 buckets and KV namespace created in IM THE CEO MCP account |
| CEO Email Handler Turso | Dedicated im-the-ceo-email-handler database exists with schema; runtime token not configured/verified |
| CEO Email Handler /readyz | Not verified externally; source readiness is expected to fail closed until dedicated secrets are installed |
| CEO Email Handler queue consumer | Intentionally not attached until Turso and cryptographic secrets pass readiness |
| CEO inbound email provider/domain | Not configured; IM THE CEO MCP account currently has no DNS zone |
| CEO outbound SMTP | CEO-account secrets exist but their values, SES account/region and sender identity are not validated; do not assume Operava credentials |
| Dashboard-to-Handler review flow | Source now targets the independent CEO Handler; end-to-end runtime test is pending |
| SMTP end-to-end delivery | Not tested |
| Dashboard screenshots | Not captured; Dashboard Worker is not deployed |

### Known release blockers

1. Provision and validate a database-scoped read/write Turso token for im-the-ceo-email-handler only. Do not reuse the CEO Dashboard database token or any Operava token.
2. Create dedicated CEO Email Handler secrets in the IM THE CEO MCP Secrets Store: CEO_EMAIL_TURSO_AUTH_TOKEN, CEO_EMAIL_INGRESS_TOKEN, CEO_EMAIL_HASH_PEPPER and CEO_EMAIL_CONTACT_ENCRYPTION_KEY. Do not copy Operava secret values.
3. Bind those secrets to the CEO Email Handler and verify /readyz returns HTTP 200.
4. Attach the CEO email queue consumer to im-the-ceo-email-handler with im-the-ceo-email-dlq, retries and bounded concurrency only after readiness passes.
5. Configure an independent inbound provider webhook or a CEO-owned domain/mail-routing setup in the IM THE CEO MCP account. Do not route Operava mail or use the Operava Email Handler as a bridge.
6. Configure the CEO reviewer map for GM, Auditor, WQC and required department approvers; require valid Access JWT, exact role identity and least privilege.
7. Validate a CEO-owned SES account, sender identity, SMTP credentials, bounce/complaint handling and reply policy before enabling outbound delivery.
8. Deploy the CEO Dashboard Worker in the IM THE CEO MCP account after Access policy and secrets are verified.
9. Run positive and negative tests for authentication, idempotency, encryption, department isolation, approvals, timing gates, queue retry/DLQ, privacy and no-send-before-approval.
10. Confirm MCP Core /readyz and Dashboard /api/readiness both return ready before declaring the full system production-ready.

The historical Operava Email Handler snapshots in this repository describe that separate Operava service only. They are not evidence of the new CEO Email Handler's readiness and must not be used to justify cross-account dependencies.

## Production release checklist

- [ ] MCP /readyz returns HTTP 200.
- [ ] Dashboard Worker deployed in the correct Cloudflare account.
- [ ] CEO-only Cloudflare Access policy and MFA/strong authentication verified.
- [ ] Dashboard JWT, exact CEO allowlist and same-origin checks pass.
- [ ] Dedicated Dashboard MCP identity is active and least-privileged.
- [ ] MCP resources and tool allowlists pass positive and negative tests.
- [ ] GM/WQC report review checks bind to the same report ID/version/hash.
- [ ] Private CEO memory isolation verified against non-CEO and department identities.
- [ ] Email Handler proxy credential synchronized and tested.
- [ ] Email Handler D1-to-Turso migration is reconciled before source deployment.
- [ ] Reviewer authorization map and OTP forwarding are configured.
- [ ] Queue, DLQ, R2, KV, AI and SMTP bindings match the intended Worker source.
- [ ] SMTP test is accepted by SES and received in a controlled mailbox.
- [ ] No duplicate send, approval bypass, stale-hash approval or private-memory leak.
- [ ] Desktop and mobile screenshots captured from the authenticated deployed Dashboard.
- [ ] Tests, typecheck, Wrangler dry-run and end-to-end checks pass.

## Repository documentation

- docs/CEO-DASHBOARD-PRODUCT-SPEC.md — product and feature specification.
- docs/CEO-DASHBOARD-UI-REQUIREMENTS.md — UI behavior and acceptance requirements.
- docs/REFERENCE-UI-MCP-MAPPING.md — module-to-MCP mapping and read/write boundaries.
- docs/DATA-ACCESS-MATRIX.md — data access and role boundaries.
- docs/LIVE-DEPLOYMENT-RECHECK-2026-11-22.md — latest verified live account inventory, corrected binding and production blockers.
- docs/LIVE-DEPLOYMENT-RECHECK-2026-11-21.md — prior historical inventory.
- workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/README.md — email intake, AI, review and SES behavior.
- workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/docs/ — Email Handler API, process, security and operations.
- [IM THE CEO MCP repository](https://github.com/DevJel/IM_THE_CEO_MCP) — MCP server, Worker transport, database and governance contracts.

---

**Proprietary — Operava / IM THE CEO MCP. Internal use.**


## Email review handover

See [CEO Dashboard Email Review and Response Integration](docs/EMAIL-REVIEW-AND-RESPONSE-INTEGRATION.md) for the protected proxy contract, unified text/HTML/PDF response process, attachment handling, agent governance and release gates.
