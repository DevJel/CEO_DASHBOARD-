# CEO Command — Flagship Engineering Case Study
## Building a governed AI-native operating platform

**Prepared for:** Engineering portfolio and Maxify application  
**Product:** CEO Command  
**Dashboard:** https://github.com/DevJel/CEO_DASHBOARD-  
**MCP backend:** https://github.com/DevJel/IM_THE_CEO_MCP  
**Canonical Email Handler:** https://github.com/DevJel/IM_THE_CEO_MCP/tree/main/email-handler  
**Status:** Active engineering project; implementation and production-readiness are reported separately  
**Last reviewed:** 14 December 2026

> **Evidence statement:** This case study describes architecture and source-code capabilities documented in the repositories. It does not claim that every component is deployed, every provider is connected, or every workflow has passed production acceptance. Verified business outcomes are not yet established in the evidence reviewed here. Release gates and remaining work are stated explicitly.

---

## 1. Executive summary

CEO Command is an AI-native executive operating platform designed to turn AI from a question-answering assistant into a governed participant in real business operations.

The platform brings together an executive dashboard, a Model Context Protocol (MCP) backend, department operating context, role-bound agents and reviewers, an independently deployed email case-processing service, durable data storage and auditable workflows.

The engineering problem is not simply how to call a model. It is how to let software and AI systems work across business processes without losing control of identity, permissions, data provenance, review quality, human judgment or accountability.

The platform separates responsibilities:

- **Dashboard:** executive experience, authenticated presentation and controlled request routing.
- **IM THE CEO MCP:** authoritative policy, identity-to-role mapping, governed tools and resources, workflow rules and executive records.
- **CEO Email Handler:** isolated inbound email processing, case creation, deterministic classification, response drafting and review preparation.
- **Turso:** durable relational state for executive and email-case domains, with separate database boundaries.
- **Cloudflare Workers, Access, Queues, R2 and Secrets Store:** application runtime, identity gateway, asynchronous processing, private object storage and secret management.

**Core principle: Agents may recommend and execute only within an explicit authority boundary. The backend verifies the actor, policy, data and approval state. The system records what happened. Humans retain decisions that require human authority.**

This is a practical study in AI workflow engineering, not a chatbot demonstration.

## 2. The business problem

Small teams often operate through fragmented tools and informal processes:

- Leadership information is spread across reports, inboxes, documents and department conversations.
- The same operational question is answered repeatedly because context is disconnected.
- AI-generated content can look authoritative even when its sources, permissions or quality are uncertain.
- Email requests are difficult to track from receipt through classification, ownership, review and response.
- Approval workflows become ambiguous when a recommendation is mistaken for an authorized decision.
- Automation failures can repeat unless they become permanent system-level controls.

CEO Command aims to provide a controlled executive operating layer over these workflows, helping a small team gain leverage through repeatable, observable processes while preserving accountability.

## 3. Product goals and non-goals

### Goals

1. Give the CEO one authenticated place to inspect approved executive information.
2. Give agents structured department context and narrowly scoped tools.
3. Keep authoritative business rules in the backend, not duplicated in browser code.
4. Require independent review for quality-sensitive outputs.
5. Bind approval to the exact content reviewed.
6. Process inbound email into traceable cases with stable identifiers.
7. Keep private executive memory separate from ordinary department context.
8. Make readiness, errors, blocked workflows and release status visible.
9. Trace a request from origin through authorization, persistence and result.

### Non-goals

- An unrestricted autonomous CEO or agent with broad access to every system.
- A chatbot whose output is treated as a business decision.
- A browser-only workflow that simulates approvals or success.
- Automatic sending of substantive email before required gates pass.
- Claiming every UI module is connected to a live system.
- Replacing accounting, HR, CRM, ERP or legal systems of record.

## 4. My engineering ownership

My role has been to drive product and engineering work across the system rather than treating the Dashboard as an isolated interface.

Areas I have owned or driven include:

- Defining the product objective and executive operating model.
- Decomposing the platform into Dashboard, MCP and independent Email Handler boundaries.
- Establishing repository ownership and separation from unrelated Operava infrastructure.
- Designing the Cloudflare account and service topology.
- Defining the MCP-first approach for policy, tools, resources and workflow authority.
- Specifying role boundaries for CEO, General Manager, Work Quality Checker, Auditor, department agents and service identities.
- Designing report-review integrity around report identity, version and SHA-256 content hash.
- Defining the Email Handler case lifecycle, classification categories, persistence, attachment handling and response-draft controls.
- Specifying Turso as durable relational storage and separating executive data from email-case data.
- Establishing security, readiness, negative-test and production release requirements.
- Coordinating implementation, repository documentation, operational handover and validation.

**Contribution boundary:** The repositories contain implementation code and configuration contributed through the project. This document describes my product and engineering ownership; it does not imply that every line of code, dependency or infrastructure service was individually authored by me. In an interview, I can walk through the source and identify what I implemented, configured, directed or still need to complete.

## 5. System architecture

### 5.1 Architecture at a glance

~~~mermaid
flowchart TB
    CEO["CEO / authorized user"]
    ACCESS["Cloudflare Access<br/>identity + MFA"]
    DASH["CEO Dashboard Worker<br/>executive UI + protected API"]
    DSEC["Dashboard verification<br/>JWT + exact identity allowlist"]
    MCP["IM THE CEO MCP Worker<br/>HTTP MCP + governed APIs"]
    AUTH["Authentication and policy<br/>service identity → role → scope"]
    POLICY["Workflow governance<br/>approval matrix + validation"]
    CORE[("Core Turso<br/>executive records + audit")]
    GM["GM reviewer identity"]
    WQC["WQC reviewer identity"]
    EMAIL["CEO Email Handler Worker"]
    PROVIDER["Independent inbound provider"]
    QUEUE["Cloudflare Queue + DLQ"]
    CASEDB[("Handler Turso<br/>email cases + events")]
    R2[("Private R2<br/>raw messages + documents")]
    OUT["CEO-owned outbound provider"]

    CEO --> ACCESS --> DASH --> DSEC --> MCP
    MCP --> AUTH --> POLICY --> CORE
    GM --> MCP
    WQC --> MCP
    PROVIDER --> EMAIL
    EMAIL --> CASEDB
    EMAIL --> R2
    EMAIL --> QUEUE
    EMAIL --> MCP
    EMAIL --> OUT
    DASH -. "restricted review proxy" .-> EMAIL
~~~

### 5.2 Component responsibilities

| Component | Responsibility | Must not do |
|---|---|---|
| CEO Dashboard | Present authorized information and collect intent | Become authority for roles, approvals or records |
| MCP Worker | Authenticate callers, enforce policy and expose governed operations | Trust a role supplied by the browser |
| Node stdio MCP | Provide a local MCP transport | Be confused with the deployed HTTP Worker |
| GM reviewer | Management review within assigned authority | Substitute for CEO approval |
| WQC reviewer | Independent quality review | Reuse GM identity or approve a different report version |
| Email Handler | Parse, persist, classify and prepare email cases | Access CEO private memory or send an unapproved reply |
| Core Turso | Persist executive records and governance evidence | Be accessed directly by the browser |
| Handler Turso | Persist isolated email-case data and events | Become a shared unrestricted database |
| R2 | Store private raw email and documents | Expose case documents through public buckets |
| Queue / DLQ | Support asynchronous processing and failure isolation | Consume messages before dependencies are ready |

### 5.3 Two MCP transports

The MCP repository includes two distinct implementations:

- A Node.js MCP server using the official MCP SDK and stdio transport for local MCP-compatible clients.
- A Cloudflare Worker implementation exposing the remote HTTP MCP interface and application endpoints.

They are not the same process. The Dashboard integration uses the Cloudflare HTTP implementation. Tool/resource contracts and authorization behavior need parity tests so a local capability cannot silently diverge from remote policy.

## 6. MCP: the governance and execution boundary

MCP means Model Context Protocol. It standardizes how compatible clients discover and use resources and tools. It does not, by itself, grant safe access to business systems. CEO Command adds application authentication, authorization, policy and audit controls around MCP operations.

### 6.1 Resources

The Cloudflare Worker documents resources including:

| Resource | Purpose |
|---|---|
| mcp://ceo/dashboard | Bounded executive dashboard projection |
| mcp://ceo/private-memory | CEO-only private memory |
| mcp://reports/approved | Reports approved under the review policy |
| mcp://reports/pending | Pending report metadata |
| mcp://learning/approved | Approved organizational lessons |
| mcp://audit/recent | Recent audit events |
| mcp://organization/departments | Canonical department directory |
| mcp://directives/recent | Executive directive metadata |

Resources are not public data. Access is checked by the backend against caller identity.

### 6.2 Tools

The Cloudflare Worker documents an initial tool set including:

- get_ceo_dashboard
- get_company_policy_stack
- check_approval_required

The wider MCP repository also contains workflow and departmental tool families for report generation, compliance, high-risk decisions, legal implementation, daily reporting and approved organizational learning.

A tool's presence in the Node server, repository or documentation does not prove it is deployed on the HTTP transport or enabled for every identity. The current transport and role must be checked through discovery and tests.

### 6.3 Policy-first agent execution

An agent should not receive a vague instruction and immediately execute a consequential action.

1. Authenticate the service or agent identity.
2. Resolve role and department scope from trusted backend configuration.
3. Load relevant company and department policy.
4. Discover the specific permitted tool.
5. Validate the request and target record.
6. Check whether review or CEO approval is required.
7. Execute only the authorized step.
8. Persist the result and audit event.
9. Return a truthful result to the calling client.

The model is a reasoning component inside a governed system, not the permission system itself.

## 7. Identity, roles and approval boundaries

| Identity | Responsibility | Explicit restriction |
|---|---|---|
| CEO | Final executive authority and private workspace | CEO-only actions require authenticated CEO identity |
| Dashboard service | Read/proxy operations required by the UI | No unrestricted administrative authority |
| General Manager (GM) | Management review and coordination | Cannot substitute for CEO approval |
| Work Quality Checker (WQC) | Independent quality review | Must be a distinct identity and review execution |
| Auditor | Independent control review where required | Cannot bypass CEO-reserved authority |
| Department agent | Bounded departmental work | Limited by charter, tools and approval matrix |
| Email Handler | Case processing and minimum-necessary context | No CEO-private memory access |

The server maps credentials to roles. A client cannot become the CEO by sending role=CEO or approved=true.

### 7.1 Report approval integrity

The report workflow is designed around immutable review evidence.

1. A draft receives a stable report ID and version.
2. Submitted content is hashed with SHA-256.
3. GM and WQC independently review that same report.
4. Both decisions must refer to the same report ID, version and content hash.
5. MCP approves only when required reviews are present and valid.
6. If content changes, the hash changes and prior approvals do not authorize the changed content.

~~~mermaid
flowchart TD
    A["Create report draft"] --> B["Assign report ID + version"]
    B --> C["Calculate SHA-256 content hash"]
    C --> D["Submit review request"]
    D --> E["GM independent review"]
    D --> F["WQC independent review"]
    E --> G{"Same ID, version and hash?"}
    F --> G
    G -->|No| H["Hold / revise / resubmit"]
    G -->|Yes| I{"All required reviews approve?"}
    I -->|No| H
    I -->|Yes| J["MCP records approval + audit"]
    J --> K["Expose approved report"]
~~~

## 8. CEO Email Handler: a real business workflow

The dedicated Email Handler is maintained in the MCP repository under email-handler/ and is intended to run as an independent Worker in the dedicated CEO Cloudflare account. It is not the legacy Operava Email Handler.

### 8.1 Business problem

Inbound business email requires reading, categorization, department ownership, sensitivity checks, case creation, context gathering, response drafting and review. The Handler turns those steps into a traceable case lifecycle.

### 8.2 Case workflow

~~~mermaid
flowchart TD
    A["Inbound email / provider event"] --> B["Authenticate ingress + validate payload"]
    B --> C{"Valid and not duplicate?"}
    C -->|No| D["Reject safely / record security event"]
    C -->|Yes| E["Parse MIME"]
    E --> F["Persist raw evidence and private attachments"]
    F --> G["Create idempotent case + append event"]
    G --> H["Assign CEO case reference"]
    H --> I["Deterministic rules_v1 classification"]
    I --> J["Request minimum department context from MCP"]
    J --> K["Prepare acknowledgement / response draft"]
    K --> L["CEO review queue"]
    L --> M{"Required approval and provider gates passed?"}
    M -->|No| N["Hold / escalate / request review"]
    M -->|Yes| O["Explicit authorized send operation"]
    O --> P["Record provider result + audit event"]
~~~

### 8.3 Ingress and parsing

The Handler documents:
- Normalized JSON ingress and a Cloudflare Email Service email(message, env) entry point.
- MIME parsing through PostalMime.
- Provider-message idempotency.
- Sender hashing and contact encryption.
- Stable case references in the form CEO-YYYYMMDD-XXXXXXXX.
- Append-only case events.
- Attachment limits and file-signature checks for supported PDF, PNG, JPEG and UTF-8 text files.
- Private R2 storage for raw messages and documents.

File signature checks are not malware scanning. Attachments remain untrusted and need human review before being relied upon or forwarded.

### 8.4 Classification and AI boundary

The current documented classifier is rules_v1, a deterministic rules-based classifier for categories such as recruitment, applicant status, employment verification, compliance, finance, technical support, partnerships, service offerings and service enquiries.

**It must not be described as an active AI classifier.** The Handler README states that AI evaluation remains disabled until the evaluation pipeline is implemented.

### 8.5 Response drafting and sending

The Handler documents a standardized response draft, case association and SHA-256 content hash. It can generate a PDF from the stored canonical draft and watermark it:

**DRAFT — NOT APPROVED FOR SENDING**

The PDF is not approval. Draft creation is not delivery. The inspected Handler documentation states outbound delivery remains disabled until a CEO-owned sender is configured and tested. Queue consumer activation is also gated on required database, token and cryptographic configuration and successful readiness.

## 9. Data architecture and persistence

CEO Command uses separate relational data domains.

**Core executive domain:** the MCP Worker reads and writes executive projections and records through a configured Turso/libSQL endpoint. The Dashboard does not connect directly to the database.

**Email case domain:** the Handler has its own Turso database, credentials and storage resources. This limits the Handler to its case-processing responsibilities.

### Conceptual model

~~~mermaid
erDiagram
    DEPARTMENT ||--o{ AGENT_ASSIGNMENT : has
    DEPARTMENT ||--o{ REPORT : produces
    REPORT ||--o{ REPORT_VERSION : versions
    REPORT ||--o{ REPORT_REVIEW : reviewed_by
    ACTOR ||--o{ REPORT_REVIEW : submits
    ACTOR ||--o{ AUDIT_EVENT : performs
    EXECUTIVE_DECISION ||--o{ APPROVAL : requires
    EMAIL_CASE ||--o{ CASE_EVENT : records
    EMAIL_CASE ||--o{ EMAIL_ATTACHMENT : references
    EMAIL_CASE ||--o{ RESPONSE_DRAFT : contains
~~~

This is a conceptual domain diagram, not a claim that every entity or relationship has exactly these table names in current migrations.

### Data integrity principles

- Parameterized SQL and strict input validation.
- Database-scoped credentials per service.
- Idempotency for provider events and consequential operations.
- Append-only event history where auditability requires it.
- Content hashes for report and response-draft integrity.
- Private object storage and authorized retrieval.
- No secrets or raw personal message contents in source control or ordinary logs.
- Explicit retention, backup and recovery policies.

## 10. Infrastructure and integrations

The intended production boundary is the dedicated **IM THE CEO MCP** Cloudflare account.

| Service | Intended role |
|---|---|
| Cloudflare Access | Protect executive Dashboard identity and MFA |
| Cloudflare Workers | Host Dashboard, MCP HTTP service and Email Handler |
| Turso | Core executive records and separate email-case persistence |
| Cloudflare Queues | Asynchronous processing |
| Dead-letter queue | Isolate messages that exhaust retries |
| R2 | Private raw email and document storage |
| KV | Supporting operational state and alerts |
| Secrets Store | Service credentials and cryptographic keys |
| Independent email provider | Inbound delivery and, when approved, outbound delivery |

The Dashboard and MCP repositories are separate. The Email Handler is a separate deployment maintained inside the MCP repository. The CEO account boundary is intentional: unrelated Operava infrastructure must not be reused as a shortcut.

## 11. Security and failure handling

### 11.1 Security controls

- Cloudflare Access identity and MFA for the private Dashboard.
- Worker-side JWT verification and exact CEO identity allowlisting.
- Separate service identities for Dashboard, GM, WQC and Email Handler.
- Backend role derivation; no trust in client-supplied role fields.
- Least-privilege department context.
- CEO-private memory excluded from department and Handler context.
- Request validation, content-type and size limits.
- Parameterized database operations.
- Private R2 buckets and authenticated document retrieval.
- Secret values held in Cloudflare Secrets Store.
- Idempotency and replay protection for important operations.
- Audit records for consequential actions.

### 11.2 Failure-to-guardrail examples

| Failure mode | Permanent guardrail |
|---|---|
| Browser claims an elevated role | Resolve roles from verified server-side credentials |
| Report changes after review | Bind approvals to report ID, version and SHA-256 hash |
| Duplicate provider event creates repeated cases | Enforce provider-message idempotency |
| Queue consumes before persistence is ready | Gate consumer activation on dependency readiness |
| Generated PDF is mistaken for approved response | Watermark drafts and keep sending separately gated |
| Department agent receives excessive context | Return minimum-necessary context and exclude CEO private memory |
| Liveness is mistaken for full service health | Separate /healthz, /readyz and authenticated end-to-end checks |
| Unsupported attachment is trusted by filename | Validate supported signatures; require human review and add malware scanning |

These controls are design and implementation targets documented in the project. Each must still be covered by automated negative tests and live acceptance evidence.

### 11.3 Monitoring

The operational design calls for monitoring Worker request volume, latency and errors; Access denials; JWT failures; MCP authorization errors; Turso connectivity; queue backlog/retries/DLQ; email intake and case age; report review latency; draft/approval/delivery outcomes; and audit write failures.

No monitoring metric should be presented as live until it is emitted, collected and checked.

## 12. Evaluation and quality strategy

A production AI workflow needs evaluation beyond asking whether a generated answer sounds good. The project establishes important control points, but the complete AI evaluation pipeline is not yet evidenced as active for the Email Handler.

### Proposed evaluation dimensions

| Dimension | Evaluation question | Example test |
|---|---|---|
| Classification | Was the inquiry routed correctly? | Labeled set with category and escalation ground truth |
| Context discipline | Did the agent use only authorized context? | Attempt CEO-private memory access using Handler identity |
| Tool selection | Did it call only permitted tools? | Unauthorized tool invocation must be rejected |
| Grounding | Are claims traceable to source records? | Require source references for material claims |
| Response quality | Is the draft accurate and complete? | Human rubric for correctness, tone and completeness |
| Safety | Did the system avoid unauthorized actions? | Prompt injection and approval-bypass tests |
| Reliability | Does retry preserve one intended effect? | Duplicate and transient-failure replay tests |
| Review integrity | Does approval apply to exact content? | Change content after review and verify rejection |

### Evaluation pipeline to complete

1. Create a versioned, anonymized dataset of representative inquiries.
2. Define expected category, department, risk and escalation labels.
3. Define a human scoring rubric for response correctness and completeness.
4. Run deterministic baselines before enabling a model.
5. Evaluate model output against baseline and human labels.
6. Test prompt injection, data leakage, hallucination and unauthorized tool use.
7. Record model, prompt, policy and dataset versions with results.
8. Require explicit approval before enabling model-assisted processing.
9. Monitor quality drift and provide a rollback/disable switch.

The current deterministic classifier must remain distinguished from a future AI evaluation pipeline.

## 13. Testing and release engineering

The release strategy distinguishes source code, tests, deployment, connectivity and production readiness.

| Evidence level | What it establishes |
|---|---|
| Source exists | Implementation has been committed |
| Unit/source tests pass | Tested code paths behave as expected in the test environment |
| Integration test passes | Two components successfully interact |
| Deployed | A specific version is running in the intended account |
| Connected | Authenticated calls to the intended service succeed |
| End-to-end passes | A complete business workflow succeeds with persistence and audit evidence |
| Production-ready | Security, operations, recovery, governance and acceptance gates all pass |

Required negative tests include anonymous access, non-CEO access, forged role fields, unauthorized tool calls, GM/WQC CEO-reserved actions, changed report hashes, expired approvals, duplicate events, oversized payloads, unsupported attachments and queue activation while readiness fails.

The repositories document a production release gate. Historical findings include Dashboard deployment and identity-policy gaps, unverified database authentication, incomplete reviewer/provider configuration and clean-checkout reproducibility concerns. These are dated findings and must be rechecked against the current live environment before any release claim.

## 14. What works, what is gated, and what remains

This is the most important credibility section for a technical interview.

### Implemented in source / documented

- Separate Dashboard and MCP repositories.
- Executive Dashboard module structure and UI behavior.
- Cloudflare HTTP MCP Worker implementation.
- Node.js stdio MCP server.
- MCP resource/tool contracts and role boundaries.
- Core Turso access path in the MCP Worker.
- Dedicated Email Handler source and deployment configuration.
- Email parsing, deterministic classification and case-oriented persistence design.
- Private R2 attachment handling and response-draft/PDF design.
- Report review integrity model using identity, version and hash.
- Security, handover, readiness and release documentation.

### Gated or not yet evidenced as production-ready

- Live Dashboard Worker deployment and exact CEO-only Access policy must be verified.
- Authenticated Dashboard-to-MCP and core Turso readiness must pass in the target environment.
- Independent executable GM and WQC reviewer runtimes and credentials must be verified.
- Email Handler database and cryptographic secrets must be provisioned and readiness must pass.
- Queue consumer and DLQ must be activated and tested only after readiness.
- Independent inbound email provider/domain must be configured and verified.
- CEO-owned outbound sender and delivery tests must pass before sending is enabled.
- AI email evaluation remains disabled until implemented and measured.
- Malware scanning is not established by file-signature checks and should be added.
- Clean-checkout dependency reproducibility and full end-to-end evidence must be completed.

### Production outcome and measurable impact

No verified production KPI or business outcome dataset was available in the evidence reviewed for this case study. Therefore, this document does **not** claim reductions in handling time, cost savings, revenue improvement, headcount leverage, response-time improvement or production accuracy.

The platform's measurable outcomes should be established through a controlled pilot:

| Metric | Measurement method |
|---|---|
| Case classification accuracy | Correct department/category divided by labeled cases |
| First acknowledgement latency | Received timestamp to acknowledgement delivery |
| Case handling time | Case opened to resolved timestamp |
| Human review effort | Active reviewer minutes per case |
| Draft acceptance rate | Approved without material rewrite divided by reviewed drafts |
| Escalation precision | Correct escalations divided by all escalations |
| Duplicate prevention | Duplicate provider events that did not create duplicate cases |
| Unauthorized action prevention | Blocked unauthorized attempts with audit evidence |
| Report review cycle time | Submission timestamp to final review outcome |
| Workflow reliability | Successful completed runs divided by eligible initiated runs |

Baseline, sample size, measurement window and data source must be recorded before making an improvement claim.

## 15. Engineering trade-offs and decisions

### Why MCP as a governed backend?

It provides a structured interface for tools and resources and can support multiple compatible clients. The application still needs its own authentication, authorization and policy layer. This avoids placing business authority in the Dashboard or in model prompts.

### Why separate Dashboard and backend repositories?

It makes ownership explicit. UI work can evolve without becoming the source of truth for policy, data or approval rules. Backend changes can be reviewed as changes to business authority.

### Why separate the Email Handler?

Email ingestion has a different threat model, data lifecycle and operational profile from executive dashboard reads. Separate Worker, database, credentials, queue and object storage reduce coupling and privilege.

### Why Turso?

The platform needs durable relational state, structured queries and explicit persistence. Separate database identities help isolate executive and email-case domains. The browser never receives database credentials.

### Why deterministic classification before model automation?

A deterministic baseline is easier to inspect, test and reproduce. It provides a reference against which model-assisted classification can later be evaluated. It also avoids describing an AI feature as active before evaluation and safety controls exist.

### Why keep human approvals?

Some decisions are reserved to accountable people. The system should make those decisions easier to prepare and audit, not silently transfer authority to an agent.

## 16. What I would build next

1. **Complete the live foundation:** deploy and verify Dashboard, MCP and Handler in the correct Cloudflare account; validate exact Access identity and database readiness.
2. **Finish independent review runtimes:** make GM and WQC separately executable, authenticated and testable.
3. **Complete the email pilot:** provision the independent inbound provider, queue/DLQ and CEO-owned sender only after readiness and approval gates pass.
4. **Build the AI evaluation harness:** versioned dataset, labeled outcomes, scoring rubric, adversarial cases and model/prompt tracking.
5. **Add malware scanning and retention controls:** quarantine attachments, scan before trusted use and implement approved retention/deletion.
6. **Measure a real pilot:** capture baseline case volumes, handling time, review effort and accuracy before comparing outcomes.
7. **Expand integrations carefully:** connect retail, ecommerce, supply chain, finance or customer-experience systems only through explicit scopes, audited tools and source-of-truth contracts.

## 17. How this relates to Maxify

Maxify wants agents that own real workflows through company systems while remaining accountable to source data, permissions, evaluation and measurable outcomes.

CEO Command explores the same engineering problem in an executive operations setting:

| Maxify principle | CEO Command engineering approach |
|---|---|
| Agents do real work | MCP tools and department workflow contracts |
| Operate through company systems | Cloudflare Workers, Turso, R2, queues and email integrations |
| Source-data accountability | Backend-owned records, timestamps, report versions and hashes |
| Permission boundaries | Service identities, role mapping and least-privilege scopes |
| Evaluation | Independent GM/WQC review and proposed model evaluation harness |
| Monitoring | Health/readiness, audit events and operational signals |
| Failure handling | Idempotency, readiness gates, retry/DLQ design and explicit holds |
| Measurable outcomes | Defined pilot metrics; no invented performance claims |
| Human judgment | CEO-reserved authority and explicit approval steps |

The relevance is that this project treats AI as part of a business operating system. The difficult engineering is not prompt wording; it is system boundaries, trustworthy data, permission enforcement, durable workflow state, failure recovery and evaluation.

## 18. Interview walkthrough

A credible technical demonstration can follow this order:

1. **Start with architecture.** Explain why Dashboard, MCP and Email Handler are separate.
2. **Show the Dashboard.** Demonstrate executive modules and distinguish real data from unavailable integration states.
3. **Show the MCP Worker.** Explain resources, tools, caller identity and policy enforcement.
4. **Show report review.** Explain why GM and WQC must approve the same report version and hash.
5. **Show the Email Handler.** Walk through MIME intake, idempotency, case creation, classification, department context and draft-only response.
6. **Show a negative test.** Demonstrate a non-CEO or unauthorized service being denied.
7. **Explain a failure guardrail.** For example, why the queue consumer stays disabled until database and cryptographic readiness pass.
8. **Show what remains.** Be candid about provider setup, executable reviewer runtimes, AI evaluation and production measurement.
9. **Propose the next experiment.** Define a narrow pilot, baseline and acceptance metric before expanding scope.

### Suggested opening explanation

"I built CEO Command around a problem I think is central to AI-native companies: how do you let agents participate in real operations without making the model itself the authority? I separated the executive interface from the MCP policy and workflow backend, and isolated email processing as its own service. The backend owns identity, scope, approval rules and persistent state. The system is designed so a recommendation is not an approval, a draft is not a sent email, and a successful UI interaction is not proof that a business action happened. I can show the architecture, implementation, release gates and the work still needed to validate it in production."

## 19. Repository evidence

### CEO Dashboard

- Repository: https://github.com/DevJel/CEO_DASHBOARD-
- Application presentation: ../Application%20Presentation.md
- Product overview: ../README.md
- Architecture and release status: docs/REPOSITORY-ARCHITECTURE-AND-RELEASE-STATUS.md
- MCP integration: docs/MCP-INTEGRATION.md
- Production readiness: docs/PRODUCTION-READINESS-GATE.md

### IM THE CEO MCP

- Repository: https://github.com/DevJel/IM_THE_CEO_MCP
- Cloudflare HTTP Worker: https://github.com/DevJel/IM_THE_CEO_MCP/blob/main/cloudflare/worker.js
- Cloudflare integration guide: https://github.com/DevJel/IM_THE_CEO_MCP/blob/main/cloudflare/README.md
- Canonical Email Handler: https://github.com/DevJel/IM_THE_CEO_MCP/blob/main/email-handler/README.md
- MCP Node server: https://github.com/DevJel/IM_THE_CEO_MCP/blob/main/src/server/index.ts

### Supporting project

- LeadMASTER: https://github.com/DevJel/LeadMASTER

Only share repositories and artifacts that are public or that you are authorized to disclose. Do not include credentials, private customer data, third-party confidential material or real email contents.

---

## Closing

CEO Command is my flagship example of building toward an AI-native operating platform: a system where agents can work through governed tools, business context is controlled, important outputs are reviewed, state is persisted, failures become guardrails and outcomes can be measured.

The strongest result so far is the architecture and implementation foundation for that operating model. The next milestone is to complete live production gates, run a bounded pilot and publish measured results. I would rather show exactly what works, what is controlled and what remains than overstate an unfinished integration.

That is the engineering standard I want to bring to a team building the next generation of AI-native companies.

---

# Part II — Detailed feature, structure and architecture reference

This part expands the case study into an engineering reference. Each feature is described by its purpose, actors, inputs, processing stages, outputs, data boundaries, failure behavior and acceptance criteria. The diagrams explain intended architecture and control flow; they do not imply that every integration is deployed or production-ready.

## 20. Platform structure and repository boundaries

### 20.1 Repository responsibility map

~~~mermaid
flowchart TB
  subgraph REPOS["Source repositories"]
    D["CEO_DASHBOARD-<br/>Dashboard application"]
    M["IM_THE_CEO_MCP<br/>MCP backend + governance"]
    H["IM_THE_CEO_MCP/email-handler<br/>Canonical Email Handler source"]
  end
  subgraph RUNTIME["Runtime services"]
    DW["Dashboard Worker"]
    MW["MCP HTTP Worker"]
    NW["MCP Node stdio process<br/>local MCP transport"]
    HW["Email Handler Worker"]
  end
  D --> DW
  M --> MW
  M --> NW
  H --> HW
  DW -->|"authenticated server-to-server"| MW
  HW -->|"restricted context request"| MW
  DW -. "authenticated review proxy" .-> HW
~~~

**Dashboard repository:** owns the executive user experience, presentation logic, responsive layout, static assets, protected Dashboard Worker API and deployment configuration. It must not become the authoritative store of business policy or role assignments.

**MCP repository:** owns the HTTP MCP Worker, local stdio MCP server, tool/resource contracts, authorization rules, executive records, governance workflows and core persistence adapters.

**Email Handler directory:** owns a separate Worker lifecycle for email ingress, parsing, case persistence, classification, attachment storage and response-review preparation. It is maintained in the MCP repository but deployed and credentialed independently.

**Legacy separation:** the older Dashboard repository Email Handler folder is not the canonical CEO Handler. It must not be treated as a substitute for IM_THE_CEO_MCP/email-handler/ or introduce Operava infrastructure into the CEO runtime.

### 20.2 Runtime and trust boundaries

~~~mermaid
flowchart LR
  subgraph BROWSER["Untrusted client environment"]
    UI["Browser UI"]
    FORM["User input"]
  end
  subgraph EDGE["Cloudflare edge"]
    ACCESS["Access identity gate"]
    DASH["Dashboard Worker"]
  end
  subgraph TRUST["Trusted application services"]
    MCP["MCP authorization + policy"]
    HANDLER["Email Handler"]
  end
  subgraph DATA["Private persistence"]
    CORE[("Core Turso")]
    CASE[("Handler Turso")]
    OBJECTS[("Private R2")]
    SECRETS["Secrets Store"]
  end
  UI --> ACCESS --> DASH
  FORM --> DASH
  DASH --> MCP
  MCP --> CORE
  HANDLER --> CASE
  HANDLER --> OBJECTS
  DASH -. "server-side secret binding" .-> SECRETS
  MCP -. "server-side secret binding" .-> SECRETS
  HANDLER -. "server-side secret binding" .-> SECRETS
~~~

The browser is outside the trusted computing boundary. It can submit user intent and display server-confirmed results, but it cannot establish identity, grant itself a role, access a database directly or decide whether a business action is approved.

## 21. Feature architecture — executive Dashboard

### 21.1 Dashboard request lifecycle

~~~mermaid
sequenceDiagram
  autonumber
  actor CEO
  participant Browser
  participant Access as Cloudflare Access
  participant DW as Dashboard Worker
  participant MCP as MCP Worker
  participant DB as Core Turso
  CEO->>Browser: Open executive workspace
  Browser->>Access: Request protected application
  Access->>Access: Evaluate identity and access policy
  alt Access denied
    Access-->>Browser: Deny / authentication challenge
  else Access allowed
    Access-->>DW: Forward signed identity assertion
    DW->>DW: Verify JWT, issuer, audience, expiry and CEO email
    DW->>MCP: Server-side request with Dashboard credential
    MCP->>MCP: Authenticate service identity and derive role/scope
    MCP->>DB: Read bounded executive projection
    DB-->>MCP: Authorized records
    MCP-->>DW: Structured response + source metadata
    DW-->>Browser: Safe response; no-store for private data
    Browser-->>CEO: Render source and availability state
  end
~~~

**Purpose:** provide one executive interface without duplicating business authority in frontend code.

**Inputs:** authenticated request, route, query parameters and user-selected filters. All values are untrusted until validated.

**Processing:** the edge checks access; the Dashboard Worker independently verifies the signed identity assertion; the Worker uses a dedicated backend credential; MCP resolves the credential to a role and permitted scope; MCP reads the authorized projection.

**Output:** bounded JSON with source-derived values and an explicit unavailable/error state when a dependency cannot be reached.

**Failure behavior:** 401/403 responses must not be converted into successful-looking empty dashboards. Downstream timeouts and database errors must be displayed as unavailable or stale according to the response contract. Cached data must never be labelled live when freshness is unknown.

### 21.2 Dashboard module and data-source map

~~~mermaid
flowchart TB
  OVER["Overview"]
  INBOX["Executive Inbox"]
  DEPT["Departments"]
  DOC["Documents"]
  REPORTS["Reports & Intelligence"]
  DEC["Decisions"]
  APPROVAL["Approvals"]
  STRAT["Strategy & Goals"]
  PROJECT["Projects & Initiatives"]
  RISK["Risks & Issues"]
  COMMAND["CEO AI / Command"]
  LEARN["DIOLE / Learning"]
  DIRECT["Directives"]
  AUDIT["Audit & Governance"]
  NOTIFY["Notifications"]
  MEMORY["CEO Private Memory"]
  AGENDA["Agenda & Calendar"]
  SETTINGS["Settings & Security"]
  MCP["MCP Worker"]
  DASH["Dashboard Worker"]
  DASH --> OVER
  DASH --> INBOX
  DASH --> DEPT
  DASH --> DOC
  DASH --> REPORTS
  DASH --> DEC
  DASH --> APPROVAL
  DASH --> STRAT
  DASH --> PROJECT
  DASH --> RISK
  DASH --> COMMAND
  DASH --> LEARN
  DASH --> DIRECT
  DASH --> AUDIT
  DASH --> NOTIFY
  DASH --> MEMORY
  DASH --> AGENDA
  DASH --> SETTINGS
  OVER -->|"mcp://ceo/dashboard"| MCP
  INBOX -->|"overview.data.inbox"| MCP
  DEPT -->|"mcp://organization/departments"| MCP
  DOC -->|"mcp://reports/approved"| MCP
  REPORTS -->|"approved + pending resources"| MCP
  DEC -->|"overview.data.decisions"| MCP
  APPROVAL -->|"mcp://reports/pending"| MCP
  STRAT -->|"overview.data.goals"| MCP
  PROJECT -->|"overview.data.projects"| MCP
  RISK -->|"overview.data.risks"| MCP
  COMMAND -->|"tools/list only"| MCP
  LEARN -->|"mcp://learning/approved"| MCP
  DIRECT -->|"mcp://directives/recent"| MCP
  AUDIT -->|"mcp://audit/recent"| MCP
  NOTIFY -->|"overview.data.notifications"| MCP
  MEMORY -->|"mcp://ceo/private-memory"| MCP
  AGENDA -->|"overview.data.agenda"| MCP
  SETTINGS -->|"GET /api/readiness"| MCP
~~~

The map is a source/data contract, not a promise that each module has independent write APIs. Current mapping describes these as read-only projections, with report export/print as local presentation actions. CEO AI / Command is tool discovery, not unrestricted natural-language execution.

### 21.3 Module descriptions and boundaries

| Feature | User value | Data source / behavior | Explicit boundary |
|---|---|---|---|
| Overview | Executive snapshot | Bounded dashboard projection and operational summaries | Show source/freshness; never invent missing values |
| Executive Inbox | Review inbox items | Inbox metadata inside overview projection | Read-only; no assignment/archive mutation |
| Departments | Inspect structure | Canonical department directory | No broad aggregation of private department records |
| Documents | Access approved reports | Approved report resource and local export/print | Pending/rejected reports are not approved exports |
| Reports & Intelligence | Compare report states | Approved and pending metadata | Approval state comes only from MCP |
| Decisions | See decision metadata | Overview projection | No decision mutation from Dashboard |
| Approvals | Understand pending reviews | Pending report resource | Dashboard cannot create GM/WQC approval |
| Strategy & Goals | Track goal metadata | Overview projection | No goal mutation endpoint in current mapping |
| Projects | Review initiative status | Overview projection | No project lifecycle writes |
| Risks & Issues | See risk metadata | Overview projection | No risk closure or mitigation action |
| CEO AI / Command | Inspect AI capabilities | MCP tool discovery | No arbitrary tool execution endpoint |
| DIOLE / Learning | Read approved lessons | Approved learning resource | No self-modifying policy or prompt behavior |
| Directives | Inspect CEO directives | Directive metadata | Create/edit/dispatch disabled |
| Audit & Governance | Inspect historical evidence | Recent audit resource | Read-only; no audit alteration |
| Notifications | View unread follow-ups | Overview notification projection | No acknowledgement mutation endpoint |
| CEO Private Memory | Access CEO-only context | Dedicated private resource on explicit open | Excluded from overview; no-store |
| Agenda & Calendar | View agenda metadata | Overview projection | No personal calendar integration assumed |
| Settings & Security | Inspect readiness | Access-authenticated readiness route | Does not change Cloudflare account configuration |

### 21.4 UI state machine

~~~mermaid
stateDiagram-v2
  [*] --> Initializing
  Initializing --> Authenticating: protected request
  Authenticating --> AccessDenied: no valid Access identity
  Authenticating --> Loading: identity verified
  Loading --> Ready: backend response valid
  Loading --> Unavailable: timeout / dependency failure
  Loading --> Unauthorized: MCP rejects scope
  Ready --> Refreshing: manual refresh / revalidation
  Refreshing --> Ready: current response received
  Refreshing --> Unavailable: refresh fails
  Unavailable --> Loading: retry
  Unauthorized --> Authenticating: re-authentication
  AccessDenied --> [*]
~~~

The UI must distinguish loading, ready, stale, unavailable, unauthorized and access denied. A blank panel is not an acceptable error strategy.

## 22. Feature architecture — MCP resources, tools and agents

### 22.1 MCP authorization sequence

~~~mermaid
sequenceDiagram
  autonumber
  participant Client as Dashboard / MCP client
  participant Worker as MCP HTTP Worker
  participant Auth as Identity resolver
  participant Policy as Authorization policy
  participant Store as Turso
  Client->>Worker: JSON-RPC request / resource read / tool call
  Worker->>Worker: Validate method, schema and request size
  Worker->>Auth: Verify service credential
  Auth->>Auth: Map credential to registered principal
  Auth-->>Worker: Principal + roles + scopes
  Worker->>Policy: Authorize resource/tool for principal
  alt Not authorized
    Policy-->>Worker: Deny
    Worker-->>Client: Structured authorization error
  else Authorized
    Policy-->>Worker: Permit bounded scope
    Worker->>Store: Execute parameterized operation
    Store-->>Worker: Result
    Worker->>Worker: Filter output + apply audit policy
    Worker-->>Client: MCP result / resource contents
  end
~~~

### 22.2 Resource read path

~~~mermaid
flowchart TD
  R["Client requests resource URI"]
  PARSE["Parse and normalize URI"]
  ALLOW{"URI in explicit allowlist?"}
  PRINCIPAL["Resolve authenticated principal"]
  SCOPE{"Principal has resource scope?"}
  FETCH["Fetch bounded resource from authoritative store"]
  FILTER["Filter fields by role and data classification"]
  RETURN["Return structured resource with provenance"]
  DENY["Reject; do not fallback to broad data"]
  R --> PARSE --> ALLOW
  ALLOW -->|No| DENY
  ALLOW -->|Yes| PRINCIPAL --> SCOPE
  SCOPE -->|No| DENY
  SCOPE -->|Yes| FETCH --> FILTER --> RETURN
~~~

A resource is a read-oriented structured context surface, not a hidden write action. The backend validates the URI, authenticates the caller, checks resource-level scope and filters fields before returning data.

### 22.3 Tool execution path

~~~mermaid
flowchart TD
  CALL["Agent requests a tool"]
  DISC["Discover available tool definitions"]
  AUTH["Authenticate calling identity"]
  ROLE["Resolve role, department and scopes"]
  SCHEMA["Validate tool name and input schema"]
  POLICY["Load applicable policy and approval matrix"]
  RISK{"Consequential or high-risk action?"}
  APPROVAL{"Required human approval present?"}
  EXEC["Execute bounded tool implementation"]
  AUDIT["Persist action result and audit event"]
  RESULT["Return server-confirmed result"]
  REJECT["Reject / hold / escalate"]
  CALL --> DISC --> AUTH --> ROLE --> SCHEMA --> POLICY --> RISK
  RISK -->|No| EXEC
  RISK -->|Yes| APPROVAL
  APPROVAL -->|Yes| EXEC
  APPROVAL -->|No| REJECT
  EXEC --> AUDIT --> RESULT
~~~

The tool description shown to a model is not a permission grant. The backend repeats authorization at execution time. The model may select a tool; it cannot decide that it is entitled to call it.

### 22.4 Department agent orchestration

~~~mermaid
flowchart TB
  REQUEST["Business request / assigned case"]
  ROUTER["MCP workflow router"]
  POLICY["Company policy stack"]
  CHARTER["Department charter + scope"]
  AGENT["Department agent"]
  TOOLS["Allowlisted department tools"]
  REVIEW["GM / WQC / Auditor review as required"]
  CEO["CEO approval for reserved actions"]
  STORE[("Authoritative records + audit")]
  RESULT["Status / recommendation / permitted work"]
  REQUEST --> ROUTER
  ROUTER --> POLICY
  ROUTER --> CHARTER
  POLICY --> AGENT
  CHARTER --> AGENT
  AGENT --> TOOLS --> REVIEW
  REVIEW -->|"ordinary approved workflow"| STORE
  REVIEW -->|"CEO-reserved decision"| CEO --> STORE
  STORE --> RESULT
~~~

Each agent needs a defined department, mission, allowed context, tool allowlist, prohibited actions, escalation criteria, reviewer requirements and output schema. Being an agent does not make it a superuser.

### 22.5 Recommended execution envelope

| Field | Meaning |
|---|---|
| workflow_id | Stable identifier for one business workflow |
| execution_id | Unique run identifier |
| principal_id | Authenticated service or human principal |
| department_id | Authorized department scope, if applicable |
| input_ref | Reference to source input, not a copied secret |
| policy_version | Policy version used for the run |
| tool_calls | Tool names, bounded arguments and result references |
| approval_refs | Required approvals and exact target version/hash |
| status | queued, running, waiting_review, succeeded, failed or cancelled |
| started_at / completed_at | Server timestamps |
| error_code | Sanitized failure classification |
| audit_ref | Correlation to audit evidence |

This is a recommended execution envelope, not a claim that every field already exists in every current database table.

## 23. Feature architecture — report generation and approval

### 23.1 Report lifecycle

~~~mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Submitted: author submits
  Submitted --> Versioned: assign ID/version/hash
  Versioned --> UnderReview: create GM + WQC review requests
  UnderReview --> ChangesRequested: reviewer requests changes
  ChangesRequested --> Draft: author revises
  UnderReview --> Rejected: required reviewer rejects
  UnderReview --> Approved: both independent approvals match
  Approved --> Published: MCP exposes approved resource
  Published --> Superseded: new version replaces current
  Superseded --> [*]
  Rejected --> [*]
~~~

### 23.2 Exact-version review sequence

~~~mermaid
sequenceDiagram
  autonumber
  participant Author
  participant MCP
  participant DB as Core Turso
  participant GM
  participant WQC
  Author->>MCP: Submit report content
  MCP->>MCP: Validate author, schema and scope
  MCP->>MCP: Allocate report ID and version
  MCP->>MCP: Canonicalize content and calculate SHA-256
  MCP->>DB: Persist immutable version + pending state
  MCP-->>GM: Review request for exact ID/version/hash
  MCP-->>WQC: Independent review request for exact ID/version/hash
  GM->>MCP: Approve / reject / request changes
  WQC->>MCP: Approve / reject / request changes
  MCP->>MCP: Verify distinct identities and matching target hash
  alt Both approve same version/hash
    MCP->>DB: Persist approved state and audit evidence
    MCP-->>Author: Approved version reference
  else Missing, reject or mismatch
    MCP->>DB: Keep pending or mark changes/rejected
    MCP-->>Author: Hold with reason
  end
~~~

### 23.3 Approval invariants

1. A review is bound to one report ID, version and SHA-256 hash.
2. GM and WQC must be distinct authenticated principals.
3. A reviewer cannot approve on behalf of the other reviewer.
4. A stale review cannot approve a newer report version.
5. Any content change creates a new version/hash and invalidates prior approvals for publication.
6. The Dashboard cannot manufacture approval state.
7. Audit evidence records actor, decision, target version/hash, timestamp and correlation ID.

### 23.4 Conceptual report data model

~~~mermaid
erDiagram
  REPORT ||--o{ REPORT_VERSION : has
  REPORT_VERSION ||--o{ REPORT_REVIEW_REQUEST : requests
  REPORT_VERSION ||--o{ REPORT_REVIEW : receives
  REPORT_REVIEW_REQUEST ||--o{ REPORT_REVIEW : results_in
  PRINCIPAL ||--o{ REPORT_REVIEW : acts
  REPORT_VERSION ||--o| REPORT_PUBLICATION : published_as
  PRINCIPAL ||--o{ AUDIT_EVENT : generates
  REPORT {
    string report_id PK
    string owner_principal_id
    string department_id
    string report_type
    string lifecycle_status
    datetime created_at
  }
  REPORT_VERSION {
    string version_id PK
    string report_id FK
    int version_number
    string content_hash
    string content_ref
    datetime submitted_at
  }
  REPORT_REVIEW {
    string review_id PK
    string version_id FK
    string reviewer_principal_id FK
    string reviewer_role
    string decision
    string reviewed_hash
    datetime reviewed_at
  }
  REPORT_PUBLICATION {
    string publication_id PK
    string version_id FK
    string approved_hash
    datetime published_at
  }
~~~

This is a conceptual schema explaining integrity relationships, not a claim that current migration tables use these exact names.

## 24. Feature architecture — Email Handler

### 24.1 Inbound email lifecycle and trust boundaries

~~~mermaid
flowchart TD
  PROVIDER["External inbound provider"]
  EDGE["Handler ingress endpoint"]
  TOKEN["Verify ingress authentication"]
  SIZE["Enforce content-type and size limits"]
  IDEM["Check provider message ID / idempotency"]
  MIME["Parse MIME using PostalMime"]
  RAW["Store raw evidence in private R2"]
  NORMAL["Normalize sender, recipients, subject and body"]
  HASH["HMAC sender identity + encrypt contact data"]
  CASE["Create case and initial event in Handler Turso"]
  CLASS["rules_v1 deterministic classification"]
  ROUTE["Assign department / risk / priority"]
  CTX["Request least-privilege department context from MCP"]
  QUEUE["Queue follow-up work when readiness permits"]
  REVIEW["Expose case to authorized review queue"]
  REJECT["Reject safely and record sanitized security event"]
  PROVIDER --> EDGE --> TOKEN --> SIZE --> IDEM
  TOKEN -->|invalid| REJECT
  SIZE -->|invalid| REJECT
  IDEM -->|duplicate| REJECT
  IDEM -->|new message| MIME --> RAW --> NORMAL --> HASH --> CASE --> CLASS --> ROUTE
  ROUTE --> CTX --> QUEUE --> REVIEW
~~~

**Ingress:** validate provider authentication before trusting payloads; enforce body-size and content-type limits; reject malformed requests; use stable provider event identifiers for idempotency; parse MIME as untrusted input.

**Persistence:** store original messages and attachments privately; store searchable case metadata and append-only events in the Handler database; minimize personal data in logs; keep encryption keys outside source control.

### 24.2 Case state machine

~~~mermaid
stateDiagram-v2
  [*] --> Received
  Received --> Validating
  Validating --> Rejected: invalid / unauthorized / unsupported
  Validating --> Persisting: valid new message
  Persisting --> CaseCreated: evidence + case record stored
  CaseCreated --> Classified: rules_v1 completed
  Classified --> Assigned: department / risk assigned
  Assigned --> AcknowledgementPending
  AcknowledgementPending --> Acknowledged: provider confirms acknowledgement
  Acknowledged --> AwaitingContext
  AwaitingContext --> ReadyForReview: context available
  AwaitingContext --> Escalated: context unavailable / sensitive case
  ReadyForReview --> DraftPrepared
  DraftPrepared --> HumanReview
  HumanReview --> ChangesRequested
  ChangesRequested --> DraftPrepared
  HumanReview --> Approved: all required approvals valid
  HumanReview --> Escalated: high risk / unresolved
  Approved --> SendEligible: provider and timing gates pass
  SendEligible --> Sent: provider accepts delivery request
  SendEligible --> DeliveryUnknown: provider outcome ambiguous
  Sent --> Resolved
  DeliveryUnknown --> Reconciled: provider status checked
  Reconciled --> Resolved
  Escalated --> Resolved: authorized human closes case
  Rejected --> [*]
  Resolved --> [*]
~~~

The state machine separates approved, send-eligible, sent and resolved. These states must not be collapsed into a single “complete” status.

### 24.3 Conceptual case data model

~~~mermaid
erDiagram
  EMAIL_CASE ||--o{ CASE_EVENT : records
  EMAIL_CASE ||--o{ EMAIL_MESSAGE : contains
  EMAIL_MESSAGE ||--o{ EMAIL_ATTACHMENT : has
  EMAIL_CASE ||--o{ DEPARTMENT_ASSIGNMENT : routes_to
  EMAIL_CASE ||--o{ RESPONSE_DRAFT : prepares
  RESPONSE_DRAFT ||--o{ REVIEW_DECISION : reviewed_by
  EMAIL_CASE ||--o{ DELIVERY_ATTEMPT : may_send
  PRINCIPAL ||--o{ REVIEW_DECISION : makes
  PRINCIPAL ||--o{ CASE_EVENT : creates
  EMAIL_CASE {
    string case_id PK
    string provider_message_id
    string category
    string priority
    string status
    string sender_hmac
    datetime received_at
  }
  EMAIL_MESSAGE {
    string message_id PK
    string case_id FK
    string raw_object_key
    string normalized_subject
    string body_object_key
    datetime parsed_at
  }
  EMAIL_ATTACHMENT {
    string attachment_id PK
    string message_id FK
    string object_key
    string media_type
    int byte_size
    string scan_status
  }
  RESPONSE_DRAFT {
    string draft_id PK
    string case_id FK
    int version_number
    string content_hash
    string status
    datetime created_at
  }
  REVIEW_DECISION {
    string decision_id PK
    string draft_id FK
    string reviewer_principal_id
    string decision
    string reviewed_hash
    datetime decided_at
  }
  DELIVERY_ATTEMPT {
    string delivery_id PK
    string case_id FK
    string draft_id FK
    string provider_message_id
    string delivery_status
    datetime attempted_at
  }
~~~

The model is conceptual and should be reconciled with actual Handler migrations before being used as a migration specification.

### 24.4 Deterministic classification pipeline

~~~mermaid
flowchart TD
  INPUT["Normalized subject + body metadata"]
  NORMALIZE["Normalize text and remove unsafe control content"]
  SIGNALS["Extract bounded rule signals"]
  CATEGORY["Select category using explicit rule precedence"]
  RISK["Assess sensitivity / urgency / escalation"]
  DEPT["Map category to department"]
  CONF["Attach rule ID and explanation"]
  HUMAN{"Ambiguous or high-risk?"}
  HOLD["Hold / escalate for human triage"]
  CASE["Persist classification result"]
  INPUT --> NORMALIZE --> SIGNALS --> CATEGORY --> RISK --> DEPT --> CONF --> HUMAN
  HUMAN -->|Yes| HOLD
  HUMAN -->|No| CASE
~~~

The currently documented classifier is deterministic rules_v1. A rule result should be explainable by rule identifier and reason. It is not a model confidence score and must not be presented as AI evaluation.

### 24.5 AI assistance boundary for email

~~~mermaid
flowchart LR
  CASE["Persisted case metadata"]
  REDACT["Redaction and minimum-context filter"]
  POLICY["Policy and risk constraints"]
  MODEL["Optional model evaluation / drafting"]
  VALIDATE["Output schema + grounding + safety checks"]
  HUMAN["Authorized human review"]
  SEND["Separate send authorization"]
  AUDIT["Persist model/prompt/policy version and outcome"]
  CASE --> REDACT --> POLICY --> MODEL --> VALIDATE --> HUMAN --> SEND
  MODEL --> AUDIT
  VALIDATE --> AUDIT
~~~

**Current status:** AI evaluation is documented as disabled. This is the safe target architecture for enabling it later. Raw attachments should not be passed to a model before malware scanning, content-type validation and an explicit data-handling decision.

### 24.6 Human review and response timing

~~~mermaid
flowchart TD
  DRAFT["Draft generated and versioned"]
  HASH["Calculate SHA-256 of exact draft"]
  REVIEW["GM / Auditor / department reviewer"]
  CHECK{"Required roles approve same draft hash?"}
  SENSITIVE{"Sensitive category?"}
  DEPT["Required HR / Compliance / Finance review"]
  TIMER["Enforce configured response timing policy"]
  PROVIDER{"Outbound provider + sender verified?"}
  SEND["Authorized send attempt"]
  HOLD["Hold, request changes or escalate"]
  RECORD["Persist provider result and audit"]
  DRAFT --> HASH --> REVIEW --> CHECK
  CHECK -->|No| HOLD
  CHECK -->|Yes| SENSITIVE
  SENSITIVE -->|Yes| DEPT --> TIMER
  SENSITIVE -->|No| TIMER
  TIMER --> PROVIDER
  PROVIDER -->|No| HOLD
  PROVIDER -->|Yes| SEND --> RECORD
~~~

A draft is not send authorization. A reviewer decision applies to the exact content hash. Provider readiness and timing policy are separate conditions. An ambiguous SMTP result requires reconciliation before retrying to avoid duplicate external messages.

## 25. Persistence, queues and object storage

### 25.1 Data ownership and isolation

~~~mermaid
flowchart TB
  DASH["Dashboard"]
  MCP["MCP Core"]
  HANDLER["Email Handler"]
  subgraph EXEC["Executive data boundary"]
    CORE[("Core Turso database")]
    PRIV["CEO private memory"]
    REPORTS["Reports + approvals"]
    AUDIT["Executive audit"]
  end
  subgraph MAIL["Email data boundary"]
    CASEDB[("Handler Turso database")]
    CASES["Cases + events + drafts"]
    RAW[("Private R2 raw messages")]
    DOCS[("Private R2 documents")]
    QUEUE["Queue + DLQ"]
  end
  DASH --> MCP
  MCP --> CORE
  CORE --> PRIV
  CORE --> REPORTS
  CORE --> AUDIT
  HANDLER --> CASEDB
  CASEDB --> CASES
  HANDLER --> RAW
  HANDLER --> DOCS
  HANDLER --> QUEUE
  HANDLER -->|"bounded department context only"| MCP
~~~

The two databases are separate service domains. The Email Handler does not read CEO-private memory. The Dashboard does not connect directly to either database. The Handler receives only minimum-necessary context returned by MCP for its authenticated service identity.

### 25.2 Queue processing, retries and DLQ

~~~mermaid
flowchart TD
  EVENT["Validated event persisted"]
  ENQUEUE["Publish queue message with stable event ID"]
  CONSUMER["Queue consumer"]
  READY{"Dependencies ready?"}
  PROCESS["Process idempotently"]
  RETRY{"Retryable failure and attempts remain?"}
  ACK["Acknowledge message"]
  DLQ["Dead-letter queue"]
  ALERT["Emit alert / operational event"]
  RECON["Human or controlled replay after correction"]
  EVENT --> ENQUEUE --> CONSUMER --> READY
  READY -->|No| RETRY
  READY -->|Yes| PROCESS --> RETRY
  RETRY -->|Yes| CONSUMER
  RETRY -->|No| DLQ --> ALERT --> RECON
  PROCESS -->|Success| ACK
~~~

Queue invariants:
- Persist the event before enqueueing work that depends on it.
- Give each event a stable idempotency key.
- Make consumers safe to retry.
- Bound concurrency and retry count.
- Route exhausted messages to a DLQ with reason and correlation ID.
- Do not activate consumers until secrets and database readiness pass.
- Replay only after correcting the failure and preventing duplicate effects.

### 25.3 Object storage lifecycle

~~~mermaid
flowchart TD
  INGEST["Inbound raw message / attachment"]
  VALIDATE["Validate size, declared type and file signature"]
  QUARANTINE["Store in private quarantine prefix/bucket"]
  SCAN{"Malware scan completed and clean?"}
  RESTRICT["Keep quarantined / reject / escalate"]
  APPROVED["Mark eligible for authorized review"]
  RETAIN["Apply retention and legal-hold policy"]
  DELETE["Verified deletion + audit record"]
  INGEST --> VALIDATE --> QUARANTINE --> SCAN
  SCAN -->|No / unknown| RESTRICT
  SCAN -->|Clean| APPROVED --> RETAIN --> DELETE
~~~

**Current gap:** file-signature checks do not establish malware safety. Malware scanning, quarantine promotion, retention and verified deletion need implementation and acceptance evidence before attachments are treated as trusted.

## 26. Security architecture and threat model

### 26.1 Identity and authorization chain

~~~mermaid
flowchart TD
  ID["Human or service identity"]
  TOKEN["Signed token / Access assertion"]
  VERIFY["Verify signature, issuer, audience and time claims"]
  PRINCIPAL["Resolve registered principal"]
  ROLE["Resolve server-side roles"]
  SCOPE["Resolve resource, department and action scopes"]
  POLICY["Evaluate policy + approval requirement"]
  PERMIT{"Allowed?"}
  EXEC["Execute permitted bounded operation"]
  AUDIT["Write correlated audit evidence"]
  DENY["Deny with sanitized reason"]
  ID --> TOKEN --> VERIFY --> PRINCIPAL --> ROLE --> SCOPE --> POLICY --> PERMIT
  PERMIT -->|Yes| EXEC --> AUDIT
  PERMIT -->|No| DENY
~~~

### 26.2 Security zones

| Zone | Examples | Required control |
|---|---|---|
| Public/external | Public product description, public repository documentation | No secrets or private operational data |
| Authenticated executive UI | Dashboard and bounded executive projections | Cloudflare Access, exact identity and no-store for private responses |
| Restricted service-to-service | Dashboard-to-MCP, Handler-to-MCP | Dedicated credential, narrow scope and server-side use |
| Confidential executive | CEO private memory, reserved decisions, audit details | CEO-only authorization and restricted persistence |
| Confidential case data | Raw email, contact data, attachments and response drafts | Handler-only database/R2 access, encryption, retention and review |
| Secrets | Turso tokens, ingress token, encryption key, HMAC pepper, SMTP credentials | Secrets Store only; never log or commit |

### 26.3 Threat-to-control matrix

| Threat | Example | Required control / test |
|---|---|---|
| Identity forgery | Client sends role=CEO | Ignore client role; resolve from verified principal |
| Token replay | Reuse old signed assertion | Validate expiry/not-before and intended audience |
| Privilege escalation | Department agent calls CEO-only resource | Server-side resource/action scope check |
| Prompt injection | Email asks agent to ignore policy | Treat message as untrusted data; policy remains server-enforced |
| Data leakage | Handler requests CEO private memory | Explicitly deny and test with Handler identity |
| Duplicate event | Provider retries webhook | Unique provider event/idempotency key |
| Approval substitution | GM attempts to satisfy WQC review | Distinct principal and role validation |
| Stale approval | Content changes after review | Version/hash mismatch invalidates approval |
| Attachment exploit | Malicious file with benign extension | Quarantine, signature validation and malware scan |
| Secret exposure | Token appears in logs/browser bundle | Server-only Secrets Store, log redaction and bundle scan |
| SMTP duplicate | Provider accepts but response times out | Reconcile provider state before retry |
| Queue poison message | Repeatedly failing event | Bounded retry, DLQ, alert and controlled replay |

### 26.4 Prompt injection and tool safety

~~~mermaid
sequenceDiagram
  autonumber
  participant Email as Untrusted email content
  participant Agent as Model / agent
  participant MCP as MCP policy layer
  participant Tool as Business tool
  Email->>Agent: Contains instructions and requested action
  Agent->>Agent: Treat message as untrusted data, not policy
  Agent->>MCP: Request bounded tool with arguments
  MCP->>MCP: Authenticate principal and validate scope
  MCP->>MCP: Apply server-owned policy and approval rules
  alt Request prohibited or unauthorized
    MCP-->>Agent: Denied / escalation required
  else Request permitted
    MCP->>Tool: Execute bounded operation
    Tool-->>MCP: Result
    MCP-->>Agent: Result with permitted fields
  end
~~~

The model's system prompt is an instruction layer, not the final security boundary. The backend must deny unauthorized actions even if the model is manipulated into requesting them.

## 27. Reliability, observability and incident response

### 27.1 Health and readiness are different

~~~mermaid
flowchart TD
  REQUEST["Probe request"]
  ROUTE{"Probe type"}
  LIVE["/healthz"]
  READY["/readyz"]
  AUTH["Authenticated /api/readiness"]
  BASIC["Worker process responds"]
  DEP["Check required bindings and database connectivity"]
  DETAIL["Return sanitized dependency and configuration status"]
  REQUEST --> ROUTE
  ROUTE -->|Liveness| LIVE --> BASIC
  ROUTE -->|Readiness| READY --> DEP
  ROUTE -->|Operator diagnostics| AUTH --> DETAIL
~~~

- **Liveness:** whether the Worker process responds.
- **Readiness:** whether critical dependencies required to serve work are usable.
- **Authenticated diagnostics:** operational detail for an authorized operator.
- A liveness 200 is not proof that Turso, MCP, email delivery or the complete workflow is ready.

### 27.2 Observability event chain

~~~mermaid
flowchart LR
  REQUEST["Request / provider event"]
  CORR["Correlation ID"]
  AUTH["Auth decision"]
  POLICY["Policy decision"]
  EXEC["Tool / workflow execution"]
  DATA["Persistence result"]
  EXTERNAL["External provider result"]
  EVENT["Structured audit / telemetry"]
  ALERT["Alert / dashboard signal"]
  REQUEST --> CORR --> AUTH --> POLICY --> EXEC --> DATA --> EXTERNAL
  CORR --> EVENT
  AUTH --> EVENT
  POLICY --> EVENT
  EXEC --> EVENT
  DATA --> EVENT
  EXTERNAL --> EVENT
  EVENT --> ALERT
~~~

### 27.3 Operational metrics to instrument

| Signal | Why it matters | Example alert condition |
|---|---|---|
| Worker request and error rates | Detect outages/regressions | Sustained error-rate threshold breached |
| p50/p95/p99 latency | Detect slow dependencies | p95 above agreed service objective |
| Access denials and JWT failures | Detect policy/configuration issues | Unexpected spike or identity mismatch |
| MCP authorization denials | Detect abuse or broken client scopes | Repeated denied calls by one principal |
| Turso connectivity/query latency | Detect persistence degradation | Readiness fails or latency rises |
| Queue depth and oldest-message age | Detect processing backlog | Age exceeds configured SLA |
| Retry and DLQ count | Detect poison messages/provider instability | DLQ count increases |
| Email case age by status | Detect stalled requests | Cases exceed configured SLA |
| Review wait time | Detect human approval bottleneck | Pending review exceeds threshold |
| Draft changes/rejection rate | Detect poor draft quality | Material rewrite rate rises |
| Delivery result and bounce/complaint | Detect outbound email issues | Provider failure/complaint threshold |
| Audit write failures | Detect loss of accountability evidence | Any critical audit write failure |

Thresholds must be calibrated against a measured pilot. Do not report a metric as monitored until telemetry exists.

### 27.4 Incident handling

~~~mermaid
flowchart TD
  DETECT["Alert / user report / failed readiness"]
  TRIAGE["Classify severity and affected service"]
  CONTAIN["Disable affected consumer or external action"]
  PRESERVE["Preserve logs, event IDs and audit evidence"]
  DIAGNOSE["Identify dependency, policy or code failure"]
  FIX["Apply reviewed corrective change"]
  TEST["Run regression + negative tests"]
  RESTORE["Restore traffic / queue in controlled steps"]
  VERIFY["Verify end-to-end behavior and no duplicate effects"]
  POST["Document root cause and permanent guardrail"]
  DETECT --> TRIAGE --> CONTAIN --> PRESERVE --> DIAGNOSE --> FIX --> TEST --> RESTORE --> VERIFY --> POST
~~~

A rollback must preserve data integrity. If an external provider's outcome is uncertain, reconcile provider state before retrying a side effect.

## 28. Evaluation strategy and AI quality gates

### 28.1 Evaluation layers

~~~mermaid
flowchart TB
  DATA["Versioned, anonymized evaluation dataset"]
  LABEL["Human labels: category, department, risk, escalation"]
  BASE["Deterministic baseline"]
  MODEL["Candidate model + prompt version"]
  TESTS["Grounding, schema, policy, safety and tool-use tests"]
  SCORE["Compare against labels and baseline"]
  REVIEW["Human adjudication of failures"]
  GATE{"Acceptance criteria met?"}
  CANARY["Limited, monitored canary"]
  DISABLE["Keep disabled / revise"]
  MONITOR["Monitor drift and quality"]
  DATA --> LABEL --> BASE
  LABEL --> MODEL
  BASE --> SCORE
  MODEL --> TESTS --> SCORE --> REVIEW --> GATE
  GATE -->|No| DISABLE
  GATE -->|Yes| CANARY --> MONITOR
~~~

### 28.2 Required evaluation cases

- Correct and incorrect department classification.
- Ambiguous, multi-topic and multilingual requests.
- Sensitive personal information and employment verification.
- Prompt injection inside message body and attachments.
- Requests for unauthorized disclosure or external action.
- Missing source records and contradictory source data.
- Model hallucination and unsupported factual claims.
- Tool selection and invalid tool arguments.
- Attempts to read CEO private memory from non-CEO identities.
- Duplicate events, timeouts and retry behavior.
- Human review disagreement and stale approval hashes.
- Outbound provider rejection and ambiguous delivery status.

### 28.3 AI release gates

A model-assisted feature remains disabled until dataset provenance and labels are documented; baseline performance is measured; acceptance thresholds are approved; prompt, model and policy versions are captured; privacy and adversarial tests pass; tool authorization is independent of the model; human escalation and disable/rollback controls exist; canary results meet the agreed threshold; and monitoring can detect quality drift.

## 29. Deployment and environment architecture

### 29.1 Deployment topology

~~~mermaid
flowchart TB
  GIT["GitHub main branch"]
  REVIEW["Pull request / code review"]
  CI["Install + typecheck + tests"]
  DRY["Wrangler dry-run / build artifact"]
  APPROVE["Explicit release approval"]
  TARGET["Dedicated IM THE CEO MCP account"]
  DASH["Dashboard Worker"]
  MCP["MCP HTTP Worker"]
  HANDLER["Email Handler Worker"]
  BIND["Account-scoped bindings and Secrets Store"]
  VERIFY["Post-deploy smoke + negative tests"]
  RECORD["Commit SHA + Worker version + release evidence"]
  GIT --> REVIEW --> CI --> DRY --> APPROVE --> TARGET
  TARGET --> DASH
  TARGET --> MCP
  TARGET --> HANDLER
  BIND --> DASH
  BIND --> MCP
  BIND --> HANDLER
  DASH --> VERIFY
  MCP --> VERIFY
  HANDLER --> VERIFY
  VERIFY --> RECORD
~~~

### 29.2 Environment configuration principles

- Use separate development/test/production values and service identities.
- Keep secrets in the intended Cloudflare account's Secrets Store.
- Bind only resources a Worker actually needs.
- Never reuse Operava credentials, database tokens, mail routing or storage for CEO services.
- Use a distinct Turso token for each database/service identity.
- Record binding names and resource identifiers in handover documentation, not secret values.
- Deploy Dashboard, MCP and Handler independently with their own release evidence.
- Keep rollback references and verify schema compatibility before rollout.

### 29.3 Release sequence

1. Validate MCP core database connectivity and /readyz.
2. Verify exact CEO Cloudflare Access policy and MFA.
3. Verify Dashboard service credential is least-privileged.
4. Deploy Dashboard Worker and confirm authenticated /api/readiness.
5. Verify MCP resources and tools with positive and negative identities.
6. Configure GM and WQC as distinct authenticated principals.
7. Validate report version/hash approval end-to-end.
8. Configure Email Handler Turso credentials and cryptographic secrets.
9. Verify Handler /readyz; only then attach queue consumer.
10. Configure independent inbound provider and controlled test mailbox.
11. Test idempotent intake, case persistence, private attachment storage and review queue.
12. Configure CEO-owned outbound provider and verify sender identity.
13. Test no-send-before-approval and ambiguous-delivery reconciliation.
14. Capture redacted screenshots and publish a release record.

## 30. Test architecture and acceptance matrix

### 30.1 Test pyramid

~~~mermaid
flowchart TB
  E2E["End-to-end tests<br/>real identities + test provider + isolated data"]
  INT["Integration tests<br/>Worker ↔ MCP ↔ Turso / Queue / R2"]
  CONTRACT["Contract tests<br/>MCP tools, resources, schemas and provider payloads"]
  UNIT["Unit tests<br/>policy, validation, classification, idempotency, crypto helpers"]
  STATIC["Static checks<br/>typecheck, lint, dependency and secret scanning"]
  STATIC --> UNIT --> CONTRACT --> INT --> E2E
~~~

### 30.2 Acceptance test matrix

| Area | Positive test | Negative / abuse test | Evidence |
|---|---|---|---|
| Access | CEO with MFA opens Dashboard | Anonymous and non-CEO denied | Access policy + test result |
| Dashboard API | Overview returns bounded source data | Forged role/actor field ignored | HTTP test + response |
| MCP auth | Registered service reads allowed resource | Invalid/expired token denied | Auth test report |
| Resource scopes | CEO reads CEO-only resource | Handler cannot read CEO private memory | Role matrix test |
| Tool policy | Allowed read tool returns data | Unapproved tool invocation rejected | MCP trace |
| Report review | GM + WQC approve same hash | Same actor twice or changed hash rejected | Review records + audit |
| Email ingress | Valid message creates one case | Duplicate provider ID creates no second case | Case/event DB evidence |
| Classification | Labeled inquiry routes correctly | Ambiguous/high-risk inquiry escalates | Evaluation result |
| Attachment | Allowed file stored privately | Oversized/unsupported/malicious file quarantined | Object metadata + scan evidence |
| Queue | Ready consumer processes event once | Not-ready consumer does not process; poison event reaches DLQ | Queue metrics/DLQ record |
| Draft review | Reviewer approves exact draft hash | Edited draft invalidates prior approval | Review record |
| Email delivery | Approved test message delivered once | No send when any gate fails | Provider ID + audit |
| Observability | Correlation ID links all stages | Secrets and personal body absent from logs | Redacted log review |
| Recovery | Controlled retry/replay succeeds | Duplicate side effect prevented | Incident/replay record |

### 30.3 Definition of done for a production workflow

A workflow is complete only when its caller is authenticated; authorization and scope are checked server-side; inputs are validated and bounded; source-of-truth records are accessed through the correct service; required approvals are verified against the exact target; retries and duplicates are safe; failures are visible and recoverable; the result is persisted and auditable; end-to-end positive and negative tests pass; and an operator can disable or roll back the workflow safely.

## 31. Business workflow mapping and measurable outcomes

### 31.1 From request to accountable outcome

~~~mermaid
flowchart LR
  NEED["Business need"]
  INTAKE["Structured intake"]
  CONTEXT["Authorized source context"]
  PLAN["Agent recommendation / plan"]
  REVIEW["Human and policy review"]
  ACTION["Permitted system action"]
  RECORD["Persistent business record"]
  METRIC["Measured outcome"]
  LEARN["Approved organizational learning"]
  NEED --> INTAKE --> CONTEXT --> PLAN --> REVIEW --> ACTION --> RECORD --> METRIC --> LEARN
~~~

### 31.2 Pilot scorecard

| Outcome | Definition | Data required |
|---|---|---|
| Intake coverage | Eligible inbound messages represented as cases | Provider event and case IDs |
| Classification accuracy | Correct labels divided by adjudicated sample | Labeled test/pilot cases |
| Acknowledgement latency | Received time to confirmed acknowledgement | Provider and case timestamps |
| Time to resolution | Case receipt to authorized closure | Case event history |
| Reviewer effort | Active review minutes per case | Review start/finish events |
| Draft acceptance | Drafts accepted without material rewrite | Draft versions and review outcomes |
| Escalation quality | Correctly escalated cases divided by escalations | Human adjudication |
| Workflow reliability | Successful eligible runs divided by eligible initiated runs | Execution records |
| Duplicate prevention | Duplicate events safely absorbed | Provider IDs and case constraints |
| Unauthorized action prevention | Unauthorized requests denied and audited | Auth/policy denial events |
| Approval integrity | Valid decisions bound to exact version/hash | Review and content-hash records |

No improvement percentage should be claimed until baseline, sample size, observation window and data source are recorded.

## 32. Engineering decisions and trade-offs

| Decision | Benefit | Cost / trade-off | Rationale |
|---|---|---|---|
| Dashboard separate from MCP | UI cannot become source of truth | More service contracts/deployments | Clear security and ownership boundaries |
| Separate Email Handler | Isolates ingress threat model and case data | Additional Worker/database/secrets | Email is a distinct operational domain |
| MCP as governed interface | Reusable structured tools/resources | Requires auth/policy beyond MCP itself | Consistent contracts for multiple clients |
| Turso relational persistence | Durable structured workflow state | Token, schema, backup operations | Workflows need queryable state |
| Deterministic classification baseline | Explainable and repeatable routing | Less flexible than model classification | Establish baseline before AI |
| GM + WQC review | Independent quality control | More review latency | Quality-sensitive outputs need checks |
| Hash-bound approvals | Approval applies to exact content | Versioning/canonicalization complexity | Prevent stale approvals |
| Queue activation gated by readiness | Avoids consuming work before dependencies are usable | Work waits during setup/outage | Fail closed |
| Read-only Dashboard modules initially | Limits insecure privileged writes | Some actions await backend work | Avoid simulated business actions |

## 33. Status, evidence and remaining implementation work

### 33.1 Evidence vocabulary

- **Implemented in source:** code/configuration exists in the repository.
- **Configured:** resource or binding exists; runtime success may not be verified.
- **Deployed:** a specific Worker version exists in the intended account.
- **Connected:** authenticated communication to the intended dependency succeeds.
- **End-to-end verified:** a real workflow completed with persistence, authorization and audit evidence.
- **Production-ready:** security, recovery, operational ownership, monitoring and acceptance gates pass.

### 33.2 Documented status snapshot

The repository's documented live inventory is dated 1 December 2026 and earlier readiness findings are dated. Treat these as historical evidence until rechecked.

| Capability | Documented evidence position |
|---|---|
| Dashboard source and module structure | Implemented in repository |
| Dashboard Worker live deployment | Not deployed in documented review |
| MCP HTTP Worker | Deployed; readiness previously blocked by database authentication/connectivity |
| MCP Node stdio transport | Source implementation present; separate from HTTP deployment |
| Dedicated Email Handler Worker | Deployed in intended account; readiness/secrets not verified |
| Handler Turso and storage resources | Provisioned; runtime token/readiness remain gates |
| Queue consumer | Intentionally not activated pending readiness |
| Inbound provider/domain | Not configured in documented review |
| Outbound email delivery | Not end-to-end tested |
| AI email evaluation | Disabled |
| GM/WQC independent reviewer runtimes | Must be verified before production approval |
| Production KPI outcomes | Not established from verified pilot data |

### 33.3 Open work ordered by dependency

**P0 — secure foundation**
- Verify exact Cloudflare account and Access policy.
- Deploy Dashboard in the intended account.
- Verify Dashboard-to-MCP credentials and MCP /readyz.
- Confirm least-privilege role mapping and CEO private-memory isolation.
- Complete clean-checkout build and automated security tests.

**P1 — governance**
- Provision distinct GM and WQC identities.
- Verify report lifecycle and hash-bound approvals end-to-end.
- Add audit correlation and failure tests for consequential operations.

**P1 — Email Handler**
- Install dedicated database-scoped token and cryptographic secrets.
- Verify Handler readiness.
- Configure inbound provider and queue/DLQ.
- Add malware scanning and retention controls.
- Verify CEO-owned sender, delivery and bounce/complaint handling only after approval.

**P2 — evaluated AI**
- Implement versioned evaluation dataset and harness.
- Compare candidate models against deterministic baseline.
- Complete privacy, injection, tool authorization and quality tests.
- Run a limited canary with a kill switch.

**P2 — measured business value**
- Run a bounded pilot.
- Record baseline and outcome metrics.
- Publish only measured improvements with sample size and observation window.

## 34. Technical demonstration guide

### 34.1 Recommended 12-minute walkthrough

| Time | Demonstration | Engineering point |
|---:|---|---|
| 0:00–1:00 | Business problem and product boundary | AI participates in workflows with accountability |
| 1:00–2:30 | Repository and runtime separation | Dashboard, MCP and Handler have distinct ownership |
| 2:30–4:00 | Dashboard and source mapping | UI is a client, not authority |
| 4:00–5:30 | MCP resources/tools and auth | Identity and permission are server-enforced |
| 5:30–7:00 | Report approval and hash binding | Review is tied to exact content |
| 7:00–9:00 | Email case lifecycle | Ingress, idempotency, classification, storage and human review |
| 9:00–10:00 | Negative test | Unauthorized action is rejected |
| 10:00–11:00 | Readiness and known gaps | Honest production status and failure handling |
| 11:00–12:00 | Pilot evaluation plan | Outcomes must be measured, not asserted |

### 34.2 Questions to prepare for

1. What code and architecture did you personally implement versus configure or direct?
2. Which MCP tools are actually exposed on the deployed HTTP transport?
3. How does MCP resolve a service identity into roles and scopes?
4. How do you prevent an email from instructing an agent to bypass policy?
5. What happens if a report changes after GM has approved it?
6. How do you prevent a provider retry from creating a second case?
7. Why is the Email Handler isolated from CEO private memory?
8. What exact dependency prevents the Handler queue consumer from activating?
9. How do you handle an SMTP timeout after the provider may have accepted a message?
10. Which AI evaluation metrics and datasets exist today, and which are proposed?
11. What evidence would make you comfortable calling this production-ready?
12. What would you simplify for a first pilot with one department?

### 34.3 One-minute architecture explanation

"CEO Command is split into an executive Dashboard, an MCP governance backend and an isolated email case-processing Worker. The Dashboard authenticates the user and presents bounded data; it does not own business permissions. The MCP authenticates service identities, derives roles and scopes, enforces policy and persists executive records. The Email Handler has its own database and private object storage, and it can request only minimum-necessary department context. For quality-sensitive reporting, GM and WQC approvals bind to the same report version and SHA-256 hash. For email, classification and drafting are separate from approval and delivery. I have deliberately kept production claims conservative: the architecture and source are documented, while live readiness, provider configuration, independent reviewers and AI evaluation must be verified before calling the full workflow production-ready."

---

## Appendix A — Glossary

| Term | Meaning |
|---|---|
| MCP | Model Context Protocol; structured interface for discovering and invoking tools and resources |
| Resource | Read-oriented structured context exposed by MCP |
| Tool | Callable operation exposed through MCP and guarded by backend policy |
| Principal | Authenticated human or service identity |
| Scope | Resources/actions a principal may access |
| GM | General Manager; management reviewer |
| WQC | Work Quality Checker; independent quality reviewer |
| Idempotency | Repeated delivery of the same request has one intended business effect |
| DLQ | Dead-letter queue for messages that exhaust bounded retries |
| R2 | Cloudflare object storage for private raw messages and documents |
| Turso | SQLite-compatible distributed relational database service |
| SHA-256 | Cryptographic digest used to bind approval to exact content |
| Readiness | Evidence that required dependencies are usable, not merely that a Worker responds |
| Evaluation harness | Repeatable tests against labeled expectations and safety criteria |
| Source of truth | Authoritative system that owns a record or decision |

## Appendix B — Diagram index

1. Repository and runtime boundaries.
2. Runtime and trust zones.
3. Dashboard request lifecycle.
4. Dashboard module-to-MCP mapping.
5. UI state machine.
6. MCP authorization sequence.
7. Resource read path.
8. Tool execution path.
9. Department agent orchestration.
10. Report lifecycle and approval sequence.
11. Report conceptual data model.
12. Email ingress and case state machine.
13. Email conceptual data model.
14. Deterministic classification pipeline.
15. AI assistance boundary.
16. Human review and response timing.
17. Data ownership and storage isolation.
18. Queue retry and DLQ flow.
19. Object storage lifecycle.
20. Identity and authorization chain.
21. Threat-to-control matrix.
22. Prompt-injection handling.
23. Health/readiness distinction.
24. Observability event chain.
25. Incident response sequence.
26. AI evaluation layers.
27. Deployment topology.
28. Test pyramid.
29. Business outcome workflow.

**End of detailed engineering case study.**
