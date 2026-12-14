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

# CEO Command — Application Presentation
## Complete Executive, Product, Architecture and Technical Reference

**Document type:** Application presentation and technical handover  
**Product:** CEO Command / CEO Dashboard  
**Dashboard repository:** DevJel/CEO_DASHBOARD-  
**Backend repository:** DevJel/IM_THE_CEO_MCP  
**Canonical CEO Email Handler:** DevJel/IM_THE_CEO_MCP/email-handler/  
**Target Cloudflare account:** IM THE CEO MCP  
**Target account ID:** c4fb0f1a45448747477cfc2749ab22ab  
**Configured MCP endpoint:** https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp  
**Review basis:** repository source and documentation inspected 14 December 2026. Historical deployment evidence is identified separately.

> **Status notice:** This document distinguishes source-code capability from live production evidence. The latest dated Dashboard release documentation inspected (2 December 2026, including a production gate with 29 November findings) labels the Dashboard release BLOCKED. Do not treat the architecture or code as proof that every Worker, credential, provider, agent, queue or database connection is live. Recheck the current Cloudflare inventory and run authenticated end-to-end tests before release.

---

# Contents

1. Executive Summary
2. Product Overview and Purpose
3. Business Objectives and Outcomes
4. System Boundaries and Source-of-Truth Rules
5. High-Level Architecture
6. Repository and Component Ownership
7. CEO Dashboard Modules
8. IM THE CEO MCP Backend
9. MCP Tools, Resources and Transports
10. Identity, Roles and Approval Authority
11. Report Creation, Review and Publication
12. CEO Email Handler and Case Management
13. Data Architecture and Turso
14. Cloudflare Infrastructure and Deployment
15. Authentication, Authorization and Security
16. API and Integration Reference
17. Operational Workflows
18. Reliability, Observability and Incident Handling
19. Testing and Quality Assurance
20. Current Implementation and Release Status
21. Production Readiness and Acceptance Criteria
22. Known Gaps, Risks and Corrective Actions
23. Roadmap and Recommended Enhancements
24. Executive Demonstration Script
25. Glossary
26. Repository Reference Index

---

# 1. Executive Summary

CEO Command is a private executive workspace intended to give the Chief Executive Officer a controlled, consolidated view of organizational performance, departments, reports, decisions, risks, compliance, approvals, communications and executive knowledge.

The platform consists of two principal applications and one independently deployed supporting service:

1. **CEO Dashboard** — the executive-facing web application. It presents information, provides navigation and controlled review experiences, authenticates the CEO through Cloudflare Access, and acts as a restricted client of the backend.
2. **IM THE CEO MCP** — the authoritative governance and operating backend. It owns MCP resources and tools, organizational policy, agent execution, role authorization, workflow state, executive records, approvals, audit evidence and protected CEO memory.
3. **CEO Email Handler** — an independent service maintained inside the MCP repository. It receives and processes inbound business email, creates cases, persists evidence, routes inquiries and exposes restricted review functionality. It is not the legacy Operava email handler.

The core architectural principle is:

**The Dashboard displays and requests. The MCP authorizes and governs. The database persists. The audit trail records. Human authority remains explicit.**

The browser must never become the source of truth. A button click, generated draft, AI recommendation or local UI state is not proof that a business action has been authorized or completed. Privileged operations must be validated by the backend, recorded and returned with a server-confirmed result.

## 1.1 Value proposition

- One executive entry point for information otherwise spread across departments and systems.
- Consistent reporting and a defined review standard.
- Separation between recommendations, reviews, approvals and execution.
- Department-specific operating instructions and least-privilege agent access.
- A controlled email case lifecycle with traceable ownership and response preparation.
- Protected executive memory and explicit learning approval.
- A foundation for auditable automation without unrestricted AI authority.

## 1.2 Intended audience

CEO and executive leadership; General Manager and department leadership; Auditor and quality-review roles; engineering, security and platform administrators; operations personnel; and future maintainers or technical reviewers.

---

# 2. Product Overview and Purpose

CEO Command is not simply a KPI dashboard, and the MCP is not merely a chatbot. It is an executive information and governance system that separates presentation, policy, execution and persistence.

### CEO Dashboard

The Dashboard is the CEO's primary visual workspace. Its responsibilities include:

- Showing executive summaries and approved organizational information.
- Displaying reports, inbox items, decisions, projects, risks, notifications and agenda projections returned by the backend.
- Providing access to department and governance information within the CEO's authorization scope.
- Displaying pending reviews and email cases when the relevant backend integration is available.
- Providing clear source, freshness, loading, unavailable and error states.
- Sending permitted requests through server-side API routes rather than exposing credentials in the browser.

### IM THE CEO MCP

The MCP is the policy and application authority. Its responsibilities include:

- Exposing structured organizational resources and tools.
- Loading department charters, operating instructions, reporting relationships and approval matrices.
- Executing defined workflows and business rules.
- Determining actor identity from credentials rather than trusting client-supplied role labels.
- Enforcing CEO-reserved decisions and approval boundaries.
- Managing report-review integrity and approved learning.
- Maintaining audit history and protected memory.
- Providing a controlled backend interface for the Dashboard and other authorized runtimes.

### CEO Email Handler

The Email Handler is a separate service for inbound email and case processing. It is responsible for:

- Parsing inbound messages and supported attachments.
- Validating ingress identity and message shape.
- Applying deterministic classification rules.
- Creating stable case identifiers and idempotent records.
- Storing sensitive message content and documents in restricted storage.
- Obtaining minimum-necessary department context from MCP.
- Preparing acknowledgements and response drafts subject to provider, policy and approval gates.
- Exposing restricted case-review endpoints to the Dashboard.

The inspected Handler documentation explicitly describes AI evaluation as disabled and outbound delivery as gated pending independent provider and credential validation. An AI binding, template or UI module does not prove those capabilities are active.

---

# 3. Business Objectives and Outcomes

| Objective | Platform support | Completion evidence |
|---|---|---|
| Executive visibility | Consolidated dashboard projections | Live authenticated MCP response with timestamps |
| Reliable reporting | Standardized reports and dual-review integrity | Same report ID, version and content hash approved by required reviewers |
| Controlled decisions | MCP-owned authority and approval matrix | Server-side authorization and immutable audit event |
| Department accountability | Charters, instructions and reporting chain | Current department registry and owner/agent scope |
| Safe AI assistance | Bounded agent tools and policy context | Tool allowlist, role-specific credentials and evaluation tests |
| Email accountability | Ticketed cases and review queue | Persisted case, event history, ownership and response status |
| Privacy | CEO-private memory and restricted content access | Positive and negative authorization tests |
| Operational continuity | Health checks, retries, queues and recovery | Tested failure, retry, recovery and rollback evidence |

The platform should reduce fragmented visibility and manual coordination. It must not replace legally required approvals, verified human judgment or authoritative systems that own external transactions.

---

# 4. System Boundaries and Source-of-Truth Rules

The two repositories are separate by design.

| Area | Owner / source of truth | Dashboard responsibility |
|---|---|---|
| Web UI and navigation | CEO_DASHBOARD- | Owns the interface |
| Dashboard Access verification | Dashboard Worker + Cloudflare Access | Verify identity before protected API data |
| MCP tools and resources | IM_THE_CEO_MCP | Consume permitted contracts |
| Department charters and policy | MCP repository | Present permitted information |
| Role and approval authorization | MCP backend | Never override or simulate |
| Executive records and audit history | MCP and configured Turso database | Display bounded projections |
| CEO-private memory | MCP | Display only through CEO-authorized routes |
| Email case lifecycle | Canonical MCP repository email-handler | Review through restricted proxy |
| Email attachments and raw evidence | Handler-owned private R2 | Never expose public object URLs |
| Credentials | Cloudflare Secrets Store / runtime bindings | Never expose to browser or source control |

## 4.1 Non-negotiable rules

1. The browser never connects directly to Turso.
2. The browser never receives MCP, reviewer, email-ingress or database secrets.
3. The Dashboard must not invent records, statuses, approvals, reports, KPI values or success messages.
4. MCP derives the caller's role from authenticated credentials.
5. Client-supplied fields such as role=CEO, approved=true, actor_id or department are not authority.
6. Consequential actions require backend authorization, preview, confirmation, idempotency and audit evidence.
7. CEO-reserved decisions cannot be approved by the GM, WQC or an ordinary department agent.
8. A draft is not approval; a PDF is not approval; an AI classification is not human review.
9. Unavailable integrations must be shown as unavailable, not replaced with mock data.
10. Preserve historical audit records. Add dated rechecks rather than silently rewriting prior findings.

## 4.2 Legacy Operava isolation

The directory workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/ in the Dashboard repository is a legacy Operava/test implementation. It is not the canonical CEO Email Handler and must not be deployed as part of the CEO platform.

Do not use its historical D1, queues, R2, SES configuration, templates or credentials as shortcuts for the CEO service. Do not deploy CEO production resources into the Operava business Cloudflare account. The canonical CEO Handler source is DevJel/IM_THE_CEO_MCP/email-handler/.

---

# 5. High-Level Architecture

## 5.1 Logical architecture

~~~mermaid
flowchart TB
    CEO["CEO / authorized browser"]
    ACCESS["Cloudflare Access<br/>Identity provider + MFA"]
    DASH["CEO Dashboard Worker<br/>UI + same-origin API"]
    DSEC["Dashboard security layer<br/>JWT validation + exact CEO allowlist"]
    MCP["IM THE CEO MCP Worker<br/>HTTP MCP endpoint"]
    MAUTH["MCP authentication<br/>credential-to-role mapping"]
    POLICY["Policy and workflow engine<br/>department scope + approval rules"]
    DB[("Core Turso database<br/>executive records + audit")]
    GM["General Manager reviewer runtime"]
    WQC["Work Quality Checker runtime"]
    EH["CEO Email Handler Worker"]
    IN["Independent inbound email provider"]
    Q["Cloudflare Queue + DLQ"]
    HDB[("Dedicated Handler Turso database")]
    R2[("Private R2<br/>raw email + documents")]
    OUT["CEO-owned outbound email provider"]

    CEO --> ACCESS --> DASH --> DSEC --> MCP
    MCP --> MAUTH --> POLICY --> DB
    GM --> MCP
    WQC --> MCP
    IN --> EH
    EH --> HDB
    EH --> R2
    EH --> Q
    EH --> MCP
    EH --> OUT
    DASH -. "restricted review proxy" .-> EH
~~~

## 5.2 Trust boundaries

- **Browser to Dashboard:** Cloudflare Access protects the application. The Dashboard Worker independently validates the Access assertion for protected routes.
- **Dashboard to MCP:** server-to-server request using a dedicated Dashboard service credential. MCP independently derives the Dashboard actor scope.
- **Reviewer to MCP:** separate GM and WQC identities and credentials.
- **Email provider to Handler:** authenticated provider ingress; the Handler validates ingress credentials and payload limits.
- **Handler to MCP:** dedicated Email Handler identity with department-context-only scope.
- **Handler to storage and queue:** private bindings and dedicated credentials.
- **Handler to outbound provider:** independent sender credentials, subject to delivery and approval gates.

## 5.3 Mutation flow

1. User requests an operation.
2. Dashboard validates session, origin, request size and input shape.
3. Dashboard sends a server-side request to MCP.
4. MCP authenticates the service identity and resolves its role.
5. MCP validates action against current policy and state.
6. MCP checks required approvals, version/hash, expiry and idempotency.
7. MCP persists the operation and audit event atomically where possible.
8. MCP returns a structured result.
9. Dashboard updates the UI only after receiving that result.

---

# 6. Repository and Component Ownership

## 6.1 Dashboard repository — DevJel/CEO_DASHBOARD-

| Path | Responsibility |
|---|---|
| src/index.ts | Dashboard Worker entrypoint, routes, Access/JWT verification and MCP client |
| src/departments/email-handling/ | Dashboard-side email policy and review integration |
| src/brand/ | Brand assets; static assets only |
| departments/email-handling/ | Historical/parallel email-handling documentation and contracts; canonical runtime remains in MCP repository |
| migrations/email-handling/ | Historical Dashboard-side schema; not the canonical Handler migration chain |
| docs/ | Product, UI, security, integration, operations and release documentation |
| tests/ | Dashboard, policy, routing, security and source tests |
| .github/workflows/validate.yml | Pull-request and push validation |
| .github/workflows/deploy.yml | Explicit, manually confirmed deployment workflow |
| wrangler.jsonc | Dashboard Worker configuration |
| MANUAL.md, HANDOVER.md, DOCUMENTATION.md | Operator and maintainer guidance |

The Dashboard owns presentation, session verification and a restricted proxy/client. It does not own authoritative executive business rules.

## 6.2 MCP repository — DevJel/IM_THE_CEO_MCP

| Path / area | Responsibility |
|---|---|
| src/server/index.ts | Node MCP server using official MCP SDK and stdio transport |
| src/lib/ | Configuration, organization and shared library behavior |
| organization/ | Organization chart, reporting chain, department authority and policy |
| departments/ | Department charters, instructions, roles and operating context |
| workflows/ | Defined multi-step processes, including daily reporting |
| orchestrator/ | Process and agent orchestration |
| skills/ | Reusable skills such as report generation |
| compliance/ | Compliance engine and recurring compliance operations |
| cloudflare/worker.js | Cloudflare HTTP MCP implementation |
| email-handler/ | Dedicated CEO Email Handler Worker, tests, configuration and documentation |
| data/ | Repository-managed policy/data artifacts where applicable |
| scripts/ | Scheduled report and compliance scripts |
| tests/ | MCP, Worker authentication/configuration and Handler source tests |

The Node stdio MCP process and Cloudflare HTTP Worker are distinct transports/implementations. A local stdio server is not itself the deployed HTTP endpoint. Keep them behaviorally aligned and test them against the same policy contracts.

## 6.3 Change ownership

- Dashboard-only visual or navigation change: Dashboard repository.
- New tool, resource, approval, permission or workflow: MCP repository first.
- Email intake, persistence, classification or outbound delivery: canonical Handler in MCP repository.
- Cross-repository API contract: update MCP contract, Dashboard adapter and integration tests together.
- Infrastructure change: update the owning Worker configuration and deployment/runbook evidence.
- Never duplicate an authoritative business rule in the UI just to make a screen appear functional.

---

# 7. CEO Dashboard Modules

The source UI defines a broad executive navigation structure. A module existing in the UI does not prove its backend actions are enabled.

| Module | Executive purpose | Expected information | Important limitation |
|---|---|---|---|
| Overview | Executive snapshot | KPIs, reports, inbox, decisions, projects, risks, notifications, agenda | Values must be backend sourced and timestamped |
| Executive Inbox | Central executive work queue | Incoming items, priority and status | Triage/assign/archive mutations require backend APIs |
| Email Review | Inspect inbound cases and proposed responses | Case details, risk, drafts, review state | Handler must be ready; no unapproved send |
| Departments | Organization-wide department view | Directory, charter and status | Only authorized department context |
| Email Handling | Email policy and routing view | Categories, handling standards and escalation | Policy display is not proof of live ingestion |
| Documents | Access approved deliverables | Approved report documents and exports | Unapproved reports must not be exported as approved |
| Reports & Intelligence | Management reporting | Approved/pending reports and metadata | MCP owns review integrity |
| Decisions | Executive decision register | Decision summary, risk and status | Mutations remain backend-governed |
| Approvals | Pending review visibility | Reviewer, version, hash, expiry and outcome | No local-only approval |
| Projects | Strategic project oversight | Health, owner, target date and status | Must reflect authoritative records |
| Goals / Strategy | Track executive objectives | Goal, measure, owner and progress | KPI definitions must be consistent |
| Risk Register | Enterprise risk visibility | Severity, likelihood, owner and mitigation | Risk acceptance may require reserved approval |
| Compliance | Monitor obligations and reminders | Compliance items, due dates and evidence | Acknowledgement is not legal sign-off |
| Audit Trail | Inspect historical activity | Actor, action, time, correlation and result | Read-only evidence |
| Organization | Reporting and authority structure | Org chart, chain and department scope | MCP policy is authoritative |
| CEO AI / Command | Controlled AI-assisted interaction | Context and permitted capabilities | Tool discovery is not arbitrary agent execution |
| CEO Private Memory | CEO-only knowledge and preferences | Private records and approved learning | Isolated from department context |
| DIOLE / Learning | Govern organizational learning | Proposed and approved lessons | Only approved lessons influence durable policy/memory |
| Notifications | Surface events requiring attention | Unread items and severity | No fake notifications |
| Settings / System Status | Inspect platform readiness | Service status and configuration metadata | Never display secret values |

## 7.1 UI quality requirements

- Premium charcoal/graphite visual system with restrained orange accents, white primary text and muted gray secondary text.
- Responsive desktop navigation and compact mobile navigation with the same information architecture.
- Clear title, description, source, last-updated time and data state for every module.
- Loading states preserve the application shell.
- Errors preserve navigation and provide retry or a clear next step.
- Keyboard access, semantic controls, visible focus, reduced-motion support and accessible contrast.
- Every interactive control has a real backend action or is disabled with a clear reason.
- Consequential actions require a review summary and explicit confirmation.
- No simulated queues, fake success toasts, local-only approvals or placeholder production records.

---

# 8. IM THE CEO MCP — Backend and Governance Layer

MCP means **Model Context Protocol**. It provides a standardized way for compatible clients and agents to discover and use governed resources and tools. MCP is not a substitute for authentication or authorization; the application must implement identity and permission checks around every protected resource and tool.

## 8.1 Main responsibilities

1. Organization context: company branding, organization chart, reporting chain, department authority and charters.
2. Policy context: operating standards, approval matrix, compliance policy and trusted-source rules.
3. Tool execution: registered business functions exposed through a controlled tool catalog.
4. Workflow orchestration: multi-step processes with explicit state and external-action boundaries.
5. Executive reporting: generation, review, approval and publication of reports.
6. Compliance: obligations, recurring reminders, evidence and acknowledgements.
7. Executive governance: decisions, directives and CEO-reserved approvals.
8. Learning and memory: protected CEO memory and approved organizational lessons.
9. Auditability: attributable actions, review decisions and execution evidence.
10. Dashboard integration: bounded projections and resources for executive consumption.

## 8.2 MCP resource examples

The Cloudflare Worker source declares resources including:

- mcp://ceo/dashboard — compact executive dashboard projection.
- mcp://ceo/private-memory — CEO-private memory.
- mcp://reports/approved — approved executive reports.
- mcp://reports/pending — reports awaiting review.
- mcp://learning/approved — approved organizational lessons.
- mcp://audit/recent — recent audit events.
- mcp://organization/departments — department directory.
- mcp://directives/recent — recent executive directives.

The Node stdio implementation also declares organization, department, reporting-chain, approval-matrix, workflow, tools-registry, skill, mission and compliance resources. Availability and authorization can differ by transport implementation and deployment version; clients should discover rather than assume.

## 8.3 Example tool families

Repository documentation references tool families for executive dashboard projection and CEO commands; department, organization and policy discovery; report generation, submission, detail and review; compliance item creation, listing and acknowledgement; daily reporting and compliance workflows; process definition discovery, start, continuation and status; high-risk decision creation and CEO decision recording; legal implementation gated by CEO approval; approved organizational learning; and audit retrieval.

Named examples include get_ceo_dashboard, list_pending_ceo_legal_decisions, acknowledge_compliance_item, record_ceo_high_risk_decision, ceo_issue_command, create_high_risk_decision, record_law_implementation and run_daily_report_workflow.

This list is illustrative, not a guarantee that every tool is deployed, exposed on every transport or enabled for every identity. Use live tool discovery and the current authorization contract.

## 8.4 Policy-first execution

Agent-style workers should load relevant company and department policy before executing a business tool. The operation must then be checked against actor scope, approval requirements and evidence rules.

A high-risk employment/legal decision must not jump directly from request to implementation. MCP records the decision, gathers required legal/auditor/management input, waits for the CEO's explicit decision, and rejects implementation if CEO approval is absent.

---

# 9. MCP Tools, Resources and Transports

| MCP concept | Meaning | Example |
|---|---|---|
| Resource | Readable context or data addressed by URI | Department charter or dashboard projection |
| Tool | Callable operation with defined input/output | Acknowledge compliance item |
| Prompt / skill | Reusable instructions or task framing | Report generation skill |
| Client | Application or agent connected to MCP | Dashboard Worker or reviewer runtime |
| Server | Process exposing resources and tools | Node stdio MCP or Cloudflare Worker |
| Transport | How messages are exchanged | stdio locally; HTTP remotely |
| Actor identity | Authenticated caller mapped to a role | CEO, Dashboard, GM, WQC, Email Handler |
| Scope | Operations/data an actor may access | Dashboard read scope or Handler department context |

## 9.1 Two transport implementations

**Node.js stdio server**
- Built with @modelcontextprotocol/sdk.
- Uses StdioServerTransport.
- Intended for local MCP-compatible clients and development/runtime integrations.
- Loads repository policy and application modules through TypeScript source.
- Is not the Cloudflare HTTP endpoint.

**Cloudflare HTTP Worker**
- Implements an HTTP MCP contract at the configured /mcp path.
- Uses server-side credentials and Turso access.
- Exposes resources, tools and bounded API projections.
- Is the intended remote transport for the Dashboard integration.
- Requires live deployment, readiness and authenticated protocol tests before it can be called production-connected.

## 9.2 Transport parity requirement

A tool available in the Node server is not automatically available in the Cloudflare Worker. Maintain an explicit parity matrix covering tool name/schema, resource URI/content type, allowed actor roles, read/write classification, validation/error semantics, audit requirements, test coverage, transport availability and version.

Do not allow a transport-specific shortcut to bypass canonical policy.

---

# 10. Identity, Roles and Approval Authority

A role is not a label a client may choose; it must be derived from a valid credential or verified session.

| Actor | Purpose | Boundary |
|---|---|---|
| CEO | Final executive authority and private workspace | CEO-only actions and private memory |
| Dashboard service | Server-side client for the Dashboard | Least-privilege projection and read/tool scope |
| General Manager (GM) | Management review and coordination | Cannot replace CEO approval |
| Work Quality Checker (WQC) | Independent quality review | Must be separately authenticated and executable |
| Email Handler | Department context and case processing | Minimum-necessary context; no CEO private memory |
| Department agents | Bounded departmental tasks | Department charter, scope and approval matrix |
| Auditor | Independent review and control evidence | Review scope; cannot make CEO-reserved decisions |

## 10.1 Reviewer separation

GM and WQC reviews must be independent. For report publication, both must review the same report identity, version and content hash. A review of an older version cannot approve a changed report.

The Dashboard architecture documentation notes that a reviewer API and WQC credential existed in a prior inspection, but a registered executable WQC agent was not found in that review. This remains a release gap until current source and runtime evidence show the complete reviewer pipeline is executable.

## 10.2 Approval levels

- Routine, low-risk work: department agent may perform within explicit charter and tool scope.
- Cross-department or material operational work: route through GM or designated reviewer.
- Quality-sensitive deliverables: independent WQC review.
- Sensitive compliance, employment, finance or legal matters: require additional designated control owners.
- CEO-reserved decisions: require explicit CEO action in authoritative MCP.
- External execution: only after required approvals and provider/operational gates pass.

An AI recommendation, summary or risk score is advisory unless policy explicitly defines an authorized deterministic action.

---

# 11. Report Creation, Review and Publication

## 11.1 Lifecycle

1. Department or workflow creates a report draft.
2. Report is normalized to the global report standard.
3. Report receives stable ID, version and content hash.
4. GM reviews the submitted version.
5. WQC independently reviews the same version.
6. MCP verifies both decisions reference the same report ID, version and hash.
7. If both required reviews approve, MCP marks the report approved.
8. Only approved reports are exposed through approved-report resources and Dashboard views.
9. If the report changes after review, the hash changes and prior approvals no longer authorize the changed content.

## 11.2 Mermaid — report approval integrity

~~~mermaid
flowchart TD
    A["Create report draft"] --> B["Normalize to report standard"]
    B --> C["Assign report ID, version and SHA-256 hash"]
    C --> D["Submit to MCP review workflow"]
    D --> E["GM review"]
    D --> F["WQC independent review"]
    E --> G{"Same report ID, version and hash?"}
    F --> G
    G -->|No| H["Hold / request changes / resubmit"]
    G -->|Yes| I{"Both required reviews approve?"}
    I -->|No| H
    I -->|Yes| J["MCP records approval and audit event"]
    J --> K["Expose approved report to CEO Dashboard"]
    H --> B
~~~

## 11.3 Why the hash matters

The hash binds approval to the exact content reviewed. Version/hash checks must apply consistently to Dashboard detail, notifications, report listings, PDF/Word/HTML export, cache keys, review endpoints and downstream publication.

---

# 12. CEO Email Handler and Case Management

The canonical CEO Email Handler is maintained in DevJel/IM_THE_CEO_MCP/email-handler/ and deployed independently from the Dashboard Worker.

It has its own database, queue, dead-letter queue, R2 buckets, KV namespace and secrets. It must not depend on Operava resources.

## 12.1 Dedicated resources documented in source

| Resource | Name / role |
|---|---|
| Worker | im-the-ceo-email-handler |
| Turso database | im-the-ceo-email-handler — Sydney / ap-southeast-2 |
| Queue | im-the-ceo-email-queue |
| Dead-letter queue | im-the-ceo-email-dlq |
| R2 raw bucket | im-the-ceo-email-raw |
| R2 documents bucket | im-the-ceo-email-documents |
| KV namespace | im-the-ceo-email-alerts |
| Secrets | CEO account Secrets Store |

## 12.2 Intake and case creation

The Handler supports a normalized JSON ingress contract and a Cloudflare Email Service email(message, env) entry point. The implementation uses PostalMime to parse raw MIME messages.

Documented normalized ingress fields include provider_message_id, sender, recipient, subject, received_at, body_text, optional body_html and optional attachments, limited by count, size and supported file signatures.

The Handler enforces provider-message idempotency, sender hashing, contact encryption and append-only case events. It assigns a stable case reference:

**CEO-YYYYMMDD-XXXXXXXX**

Attachment acceptance is limited to supported types and content-signature checks. Documented types are PDF, PNG, JPEG and UTF-8 plain text, with per-file and total-size limits. Accepted files are stored in private R2 buckets; raw metadata stores object references rather than duplicating base64 payloads.

**Important:** signature/type checks are not malware scanning. Attachments remain untrusted input and must be reviewed before they are opened, relied upon or forwarded.

## 12.3 Deterministic classification

The Handler documentation describes a rules_v1 deterministic classifier. It maps inquiry categories to department sets, including recruitment and applicant status, employment verification, compliance, finance, technical support, partnerships, service offerings and service enquiries.

Do not describe this classifier as AI. The inspected Handler README explicitly states that AI evaluation is disabled until its evaluation pipeline is implemented.

## 12.4 Department context

The Handler calls MCP using its dedicated Email Handler identity to obtain restricted department context. Context must be limited to the minimum information required to classify, route and prepare a response. CEO private memory is excluded.

Sensitive categories require extra review. Examples include employment verification, payment or bank-detail changes, refunds, disputes, suspected fraud and legal/compliance matters.

## 12.5 Acknowledgement, draft and sending boundaries

The Handler documentation describes a standardized inquiry response template containing:
- Case/ticket reference.
- Subject and handling department.
- Inquiry summary.
- Response text.
- Requested documents/actions.
- Next steps and expected update.
- Received-attachment list.
- Thread-continuity instructions.
- Draft-only footer.

A response draft is stored canonically and associated with a SHA-256 content hash. PDF generation uses that stored draft and adds a clear **DRAFT — NOT APPROVED FOR SENDING** watermark. PDF creation is not approval and does not trigger outbound email.

The inspected Handler README states that outbound delivery remains disabled until a CEO-owned sender is configured and tested. The email queue consumer is gated until required database, token and cryptographic secrets are configured and readiness passes. AI evaluation is disabled. These are explicit limitations.

## 12.6 Mermaid — email case lifecycle

~~~mermaid
flowchart TD
    A["Inbound provider webhook / email event"] --> B["Authenticate ingress and validate payload"]
    B --> C{"Valid, supported and not duplicate?"}
    C -->|No| D["Reject safely / record minimal security event"]
    C -->|Yes| E["Parse MIME and normalize message"]
    E --> F["Store raw evidence and attachments privately"]
    F --> G["Create idempotent case and append event"]
    G --> H["Assign stable CEO case number"]
    H --> I["Apply deterministic rules_v1 classification"]
    I --> J["Request least-privilege department context from MCP"]
    J --> K["Create acknowledgement / response draft"]
    K --> L["Restricted CEO review queue"]
    L --> M{"Required reviews and provider gates passed?"}
    M -->|No| N["Hold, request review or escalate"]
    M -->|Yes| O["Explicit authorized send operation"]
    O --> P["Provider delivery result + audit event"]
~~~

## 12.7 Email Handler endpoints documented

| Endpoint | Purpose | Access / notes |
|---|---|---|
| GET /healthz | Process liveness | Does not prove dependencies are ready |
| GET /readyz | Dependency readiness | Requires configured bindings and database reachability |
| POST /ingest | Normalized authenticated provider ingress | Fails closed until readiness passes |
| GET /api/overview | Restricted review summary | Internal review proxy |
| GET /api/review-queue | CEO review queue | CEO-only |
| GET /api/cases/:id | Case detail | CEO-only |
| GET /api/ai-playground | AI evaluation status | Reports disabled until implemented |
| POST /api/cases/:id/response-draft | Store canonical response draft | Does not send |
| POST /api/cases/:id/pdf-draft | Create watermarked PDF draft | Does not approve or send |

Verify the current Handler source for the complete route list before changing integrations.

---

# 13. Data Architecture and Turso

The platform uses Turso/libSQL for durable relational records. The Dashboard does not connect to Turso directly. MCP and Handler use separate database identities and endpoints.

## 13.1 Core executive database

The Cloudflare MCP Worker source validates the configured database endpoint against an approved Turso host and sends parameterized SQL through the Turso HTTP pipeline.

The dashboard projection source reads compact summaries for approved executive reports, executive inbox items, decisions, strategic goals, projects, risk register items, unread notifications, executive agenda and approved organizational lessons.

The projection intentionally excludes large report/inbox bodies and CEO private memory from the ordinary overview response.

## 13.2 Dedicated Email Handler database

The Handler has its own Turso database and database-scoped authentication token. It persists case state, event history, message metadata, response drafts and related references. It is separate from the core executive database to isolate the email service's data and runtime permissions.

## 13.3 Conceptual data model

The following is a conceptual model, not a claim that every table has exactly these names or columns in current migrations.

~~~mermaid
erDiagram
    DEPARTMENT ||--o{ AGENT_ASSIGNMENT : contains
    DEPARTMENT ||--o{ REPORT : produces
    REPORT ||--o{ REPORT_REVIEW : receives
    REPORT ||--o{ REPORT_VERSION : versions
    EXECUTIVE_DECISION ||--o{ APPROVAL : requires
    EXECUTIVE_DECISION ||--o{ AUDIT_EVENT : records
    PROJECT ||--o{ RISK : tracks
    EMAIL_CASE ||--o{ CASE_EVENT : records
    EMAIL_CASE ||--o{ EMAIL_ATTACHMENT : references
    EMAIL_CASE ||--o{ RESPONSE_DRAFT : contains
    ACTOR ||--o{ AUDIT_EVENT : performs
    ACTOR ||--o{ REPORT_REVIEW : submits
~~~

## 13.4 Data integrity requirements

- Use parameterized queries; never concatenate untrusted input into SQL.
- Enforce unique provider message IDs for idempotent email intake.
- Keep case events append-only where workflow requires history.
- Use version and content hash for report review integrity.
- Separate databases and tokens by service boundary.
- Store secrets in Cloudflare Secrets Store, not in application tables or repository files.
- Define retention and deletion rules for personal data and attachments.
- Back up and test restoration before production data is considered protected.
- Record schema migration version and result for each release.

---

# 14. Cloudflare Infrastructure and Deployment

## 14.1 Intended account boundary

All CEO Dashboard, MCP Core and CEO Email Handler production resources are intended for the dedicated IM THE CEO MCP Cloudflare account, account ID c4fb0f1a45448747477cfc2749ab22ab.

The Dashboard architecture map identifies these intended Workers:
- ceo-dashboard
- im-the-ceo-mcp
- im-the-ceo-email-handler

The Email Handler is deployed independently even though it is maintained in the MCP repository.

## 14.2 Deployment architecture

~~~mermaid
flowchart TB
    GH1["GitHub: CEO_DASHBOARD-"] --> CI1["Validate workflow"]
    CI1 --> DR1["Typecheck + tests + Wrangler dry run"]
    DR1 --> APPROVE1["Manual release approval"]
    APPROVE1 --> WD["Cloudflare Worker: ceo-dashboard"]

    GH2["GitHub: IM_THE_CEO_MCP"] --> CI2["Build + lint + tests"]
    CI2 --> DR2["Worker / stdio / Handler validation"]
    DR2 --> APPROVE2["Manual release approval"]
    APPROVE2 --> WM["Cloudflare Worker: im-the-ceo-mcp"]
    DR2 --> APPROVE3["Independent Handler release gate"]
    APPROVE3 --> WE["Cloudflare Worker: im-the-ceo-email-handler"]

    WD --> WM
    WE --> WM
    WM --> DB[("Core Turso")]
    WE --> HDB[("Handler Turso")]
    WE --> Q["Queue + DLQ"]
    WE --> R2["Private R2"]
~~~

## 14.3 Secret and binding map

Names below are configuration identifiers, not secret values.

| Runtime | Binding | Secret Store name / purpose |
|---|---|---|
| Dashboard | MCP_URL | CEO_MCP_URL |
| Dashboard | MCP_TOKEN | CEO_DASHBOARD_CLIENT_TOKEN |
| Dashboard | ADMIN_EMAIL | Exact CEO email allowlist |
| MCP | CEO_DASHBOARD_CLIENT_TOKEN | Dashboard service identity |
| MCP | GM_REVIEW_TOKEN | GM reviewer identity |
| MCP | WQC_REVIEW_TOKEN | WQC reviewer identity |
| MCP | EMAIL_HANDLER_TOKEN | Dedicated Handler identity |
| MCP | TURSO_DATABASE_URL / TURSO_DATABASE_TOKEN | Core database endpoint and token |
| Email Handler | INGRESS_TOKEN | CEO_EMAIL_INGRESS_TOKEN |
| Email Handler | HASH_PEPPER | CEO_EMAIL_HASH_PEPPER |
| Email Handler | CONTACT_ENCRYPTION_KEY | CEO_EMAIL_CONTACT_ENCRYPTION_KEY |
| Email Handler | TURSO_AUTH_TOKEN | CEO_EMAIL_TURSO_AUTH_TOKEN |
| Email Handler | MCP_TOKEN | CEO_EMAIL_HANDLER_TOKEN |
| Email Handler | MCP_URL | CEO_MCP_URL |
| Email Handler | EMAIL_REVIEW_PROXY_TOKEN | Dashboard-to-Handler restricted proxy |
| Email Handler | ADMIN_EMAIL | CEO identity validation |

Reconcile exact active binding names against each Worker configuration and live account inventory at deployment time. Secret values are write-only; verify credentials through controlled authenticated tests, never by printing them.

## 14.4 Email service resources

The Handler configuration includes a producer queue, private R2 buckets, KV namespace, AI binding and scheduled trigger. However, source documentation gates queue consumer activation on readiness and states that the AI evaluation pipeline is disabled. A provisioned binding is not proof that a consumer is active or that AI evaluation is implemented.

## 14.5 Domain and mail routing

The Handler documentation states that the CEO account did not have an independently configured DNS zone at the time of the recorded review. It warns not to reuse Operava's domain or mail routing as a shortcut. An independently owned domain/provider and verified routing arrangement are prerequisites for production inbound email.

---

# 15. Authentication, Authorization and Security

Security is layered. No single Access policy or bearer token replaces backend authorization.

## 15.1 Dashboard authentication

1. CEO opens the private Dashboard.
2. Cloudflare Access authenticates identity and applies the configured MFA policy.
3. Dashboard Worker receives the Access assertion.
4. Worker validates JWT signature, issuer, audience, expiry, not-before and subject.
5. Verified email is matched against the server-side CEO allowlist.
6. Only then may protected API routes continue.

The public sign-in landing page must not collect or store credentials itself. The protected session route must be covered by the intended Access application.

## 15.2 Service-to-service authentication

- Dashboard uses its own dedicated, least-privilege MCP token.
- MCP resolves the caller's role from the matching service credential.
- GM and WQC have separate credentials and runtime boundaries.
- Email Handler uses a dedicated identity restricted to required department-context and case operations.
- Token values must never be reused across unrelated services or placed in browser storage.

## 15.3 Authorization checks for mutations

A privileged operation should validate authenticated actor and service identity, role and permission scope, target record and current state, department and ownership restrictions, required reviewer decisions, exact report/action version and content hash, approval expiry and revocation, idempotency key and replay protection, origin/CSRF controls, request schema/body size/content type, and audit correlation/outcome.

## 15.4 Privacy and data minimization

- CEO private memory is CEO-only.
- Department context excludes CEO private memory.
- Email Handler obtains only context required for classification and response preparation.
- Do not log raw email bodies, OTPs, credentials, private memory or unnecessary personal data.
- Encrypt contact information and restrict raw email objects.
- Do not make R2 attachment buckets public.
- Do not expose raw storage URLs to the browser.
- Use authorized downloads through the review proxy.
- Establish data retention, legal hold and deletion procedures.

## 15.5 Threat model and mitigations

| Threat | Mitigation |
|---|---|
| Non-CEO accesses Dashboard | Exact Access identity policy, MFA and Worker-side JWT verification |
| Browser forges CEO role | MCP derives actor from credential; ignores client role assertions |
| Stolen Dashboard token has excessive scope | Dedicated least-privilege token, rotation and restricted tool allowlist |
| GM/WQC approves CEO-reserved action | Role-specific authorization and negative tests |
| Report changed after review | Version + SHA-256 integrity check |
| Duplicate inbound webhook | Provider-message idempotency |
| Malicious email attachment | Type/signature allowlist, size limits, private quarantine and human review; add malware scanning |
| Prompt injection in email content | Treat inbound content and attachments as untrusted data; separate data from instructions |
| Secret leaks through logs | Redaction, no secret logging and restricted observability |
| Replay of approved operation | Expiry, idempotency and action-hash verification |
| Database endpoint substitution | Host allowlist and HTTPS validation |
| Cross-account resource leakage | Explicit CEO account boundary and dedicated resource ownership |

---

# 16. API and Integration Reference

## 16.1 Dashboard routes documented by MCP integration guide

| Method | Route | Purpose |
|---|---|---|
| GET | /api/overview | Bounded executive overview |
| GET | /api/resources | Discover permitted MCP resources |
| GET | /api/resource?uri=mcp://... | Read a permitted resource |
| GET | /api/report?id=... | CEO-only approved report detail |
| GET | /api/tools | Discover Dashboard-allowlisted tools |
| POST | /api/tool | Invoke an allowlisted read-only tool |
| GET | /healthz | Dashboard process liveness |
| GET | /readyz | Readiness, where implemented by deployed version |
| GET | /api/readiness | Authenticated integration readiness check, where configured |

Confirm current Dashboard Worker source and live deployment for exact route behavior. Documentation is not a deployment guarantee.

## 16.2 MCP HTTP interface

The configured remote MCP endpoint is:

https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp

The Dashboard integration describes this as a Streamable HTTP JSON-RPC MCP transport. The Cloudflare Worker also exposes restricted application routes, including a CEO-only dashboard projection and a restricted Email Handler department-context endpoint.

## 16.3 Health semantics

- **Liveness:** process is responding.
- **Readiness:** required dependencies and credentials are configured and reachable.
- **Authenticated integration test:** intended identity can call intended endpoint and receive an authorized response.
- **End-to-end workflow test:** complete business lifecycle works, including persistence, authorization and audit evidence.

A 200 liveness response is not proof of database, queue, provider or MCP readiness.

---

# 17. Operational Workflows

## 17.1 CEO dashboard read workflow

~~~mermaid
sequenceDiagram
    actor CEO
    participant Browser
    participant Access as Cloudflare Access
    participant Dashboard as Dashboard Worker
    participant MCP as MCP Worker
    participant DB as Core Turso

    CEO->>Browser: Open CEO Command
    Browser->>Access: Authenticate / MFA
    Access-->>Browser: Access session
    Browser->>Dashboard: GET /api/overview + Access assertion
    Dashboard->>Dashboard: Verify JWT and exact CEO identity
    Dashboard->>MCP: Authenticated MCP request
    MCP->>MCP: Resolve Dashboard actor and read scope
    MCP->>DB: Read bounded projection
    DB-->>MCP: Executive projection
    MCP-->>Dashboard: Authorized response + generated_at
    Dashboard-->>Browser: Data + source/freshness metadata
~~~

## 17.2 Controlled privileged action

~~~mermaid
sequenceDiagram
    actor CEO
    participant UI as Dashboard UI
    participant DW as Dashboard Worker
    participant MCP as MCP policy engine
    participant DB as Turso

    CEO->>UI: Request consequential action
    UI->>DW: Submit validated request
    DW->>DW: Verify session, origin and schema
    DW->>MCP: Forward with service identity + idempotency key
    MCP->>MCP: Resolve actor, scope and policy
    MCP->>DB: Read current state and approvals
    DB-->>MCP: Current state
    MCP->>MCP: Check hash, expiry and required reviewers
    alt Authorized and confirmed
        MCP->>DB: Persist action + audit event
        DB-->>MCP: Commit result
        MCP-->>DW: Server-confirmed outcome
        DW-->>UI: Display completed state
    else Not authorized / incomplete
        MCP-->>DW: Denial or pending-review result
        DW-->>UI: Display truthful blocked state
    end
~~~

## 17.3 Compliance workflow

1. Load current compliance policy and calendar.
2. Identify due or overdue items.
3. Generate a reminder or create a compliance item using the MCP workflow.
4. Assign an accountable department/owner.
5. Capture acknowledgement and supporting evidence.
6. Escalate unresolved or high-risk items through the approval matrix.
7. Record outcome in audit history.
8. Present current status in the Dashboard.

A reminder is not evidence of compliance. An acknowledgement is not legal approval unless policy explicitly defines it as such.

## 17.4 Daily reporting workflow

The MCP repository includes a daily-report script/workflow. The Cloudflare integration guide documents a recommended Asia/Manila schedule of 17:30 for the daily report chain and 08:00 for compliance reminders. Treat these as documented recommendations until actual scheduler configuration and execution logs are verified.

---

# 18. Reliability, Observability and Incident Handling

## 18.1 Failure behavior

- If Access validation fails, protected routes fail closed.
- If MCP is unavailable, show service-unavailable state and preserve navigation.
- If Turso is unavailable, readiness fails and data must not be labeled live.
- If queue dependencies are missing, do not activate consumers.
- If an inbound message cannot be persisted, do not acknowledge successful acceptance.
- If an approval service is unavailable, hold the operation.
- If an email provider fails, retain the case and record delivery failure for controlled retry.
- If a report version/hash changes, invalidate prior approvals for that content.
- If a message is duplicated, idempotency prevents duplicate case creation or delivery.

## 18.2 Monitoring signals

Minimum recommended signals:
- Worker request volume and error rate.
- Access denials and JWT verification failures.
- MCP request latency and error classes.
- Turso connectivity, query latency and migration state.
- Queue backlog, retry count and dead-letter count.
- Email ingress accepted/rejected/duplicate counts.
- Case age by department and SLA state.
- Draft, approval, send and delivery outcomes.
- Report submission, review and publication latency.
- Audit event write failures.
- Secret/binding readiness metadata without secret values.

## 18.3 Incident response

1. Identify affected component and time window.
2. Check liveness, readiness and dependency health separately.
3. Preserve correlation IDs and sanitized logs.
4. Determine whether data was persisted before retrying.
5. Pause affected consumer or mutation path if integrity is uncertain.
6. Avoid manual database edits unless an approved recovery procedure exists.
7. Reconcile queue, case and audit records.
8. Rotate potentially exposed credentials.
9. Restore service and run positive/negative smoke tests.
10. Record timeline, root cause, remediation and follow-up controls.

---

# 19. Testing and Quality Assurance

## 19.1 Test layers

| Layer | What it proves |
|---|---|
| Static analysis / TypeScript | Type and compile-time consistency |
| Unit tests | Pure policy, parser and validation behavior |
| Source/config tests | Critical Worker bindings and security invariants |
| MCP contract tests | Resource/tool schemas and error behavior |
| Authorization tests | Allowed and denied actor/action combinations |
| Database tests | Migrations, constraints, idempotency and transactions |
| Integration tests | Dashboard-to-MCP and Handler-to-MCP |
| End-to-end tests | Full executive and email workflows |
| Deployment smoke tests | Correct Worker, account, route, bindings and version |
| Recovery tests | Retry, DLQ, rollback, backup and restore |

## 19.2 Required negative tests

- Anonymous browser cannot access protected API.
- Non-CEO identity is denied.
- Valid Access identity without required MFA is denied by policy.
- Dashboard token cannot access CEO private memory or reviewer-only operations unless explicitly authorized.
- GM cannot perform CEO-reserved approval.
- WQC cannot perform CEO-reserved approval.
- Email Handler cannot read CEO private memory.
- Altered report hash invalidates prior approval.
- Expired approval is rejected.
- Duplicate idempotency key does not duplicate execution.
- Browser-supplied role/actor/approval fields do not change authority.
- Untrusted URL is rejected by trusted-source policy.
- Malformed or oversized email payload is rejected.
- Unsupported attachment is rejected.
- Queue consumer remains disabled when readiness fails.
- No outbound message is sent from a draft-only or unapproved state.

## 19.3 Clean release validation

Run validation from a clean checkout with reproducible dependency installation. The Dashboard architecture review identified the absence of a committed package lockfile as a release concern. Add and verify a lockfile-based installation process before relying on CI as reproducible evidence.

For each release, record commit SHA, build/test results, Wrangler dry-run, Worker version ID and deployment time, target Cloudflare account, binding names/resource identifiers (never secret values), Access policy evidence, Turso health and migration status, positive/negative test evidence, screenshots and rollback reference.

---

# 20. Current Implementation and Release Status

This section separates **source-code evidence** from **live production evidence**.

| Component | Source/documentation evidence | Production conclusion |
|---|---|---|
| Dashboard UI | Responsive executive shell and module map documented | Source exists; deployment not verified |
| Dashboard Worker | Entrypoint, Access validation and MCP adapter documented | Dated release review reported Worker absent |
| MCP Node server | TypeScript MCP server using stdio transport exists | Local stdio implementation exists; not proof remote endpoint is live |
| MCP Cloudflare Worker | cloudflare/worker.js exists with HTTP MCP/resource/tool logic and Turso access | Code exists; live version/readiness must be verified |
| Core Turso | Worker source has approved endpoint and authenticated query path | Runtime authentication/readiness not verified in dated Dashboard gate |
| GM reviewer | Role identity represented in MCP Worker auth mapping | Executable reviewer workflow must be tested |
| WQC reviewer | Role identity represented in MCP Worker auth mapping | Prior review did not find a registered executable WQC agent; verify current state |
| CEO Email Handler | Dedicated Worker source, config, docs and tests exist | Readiness, queue activation and provider delivery remain gated |
| Email AI evaluation | Handler docs state it is disabled | Do not present as active |
| Outbound email | Handler docs state delivery is disabled pending CEO-owned sender setup and testing | Do not claim production sending |
| Independent inbound domain/provider | Handler docs state independent setup is required | Not verified |
| Legacy Operava Handler | Legacy source folder exists in Dashboard repo | Not a CEO runtime dependency; do not deploy |

## 20.1 Historical release findings

The Dashboard's dated production gate (29 November 2026) recorded:
- Dashboard Worker was not present in the designated Cloudflare account's Worker inventory at that review.
- Turso database existed, but runtime token authentication had not been verified.
- An Access application policy allowed an entire Operava email domain rather than an exclusive CEO identity.
- A required email-review proxy secret was not found in the inspected Secrets Store inventory.
- Exact CEO Access/MFA verification and end-to-end tests remained release requirements.

The repository architecture review dated 2 December 2026 continued to label the Dashboard release BLOCKED and listed additional gaps, including Handler database token/readiness, independent email provider setup, WQC executable agent, clean-checkout reproducibility and end-to-end evidence.

These are dated findings, not proof that no later change occurred. Recheck live resources before release. Until new evidence is recorded, do not mark the application production-ready.

## 20.2 Status vocabulary

- **Specified:** described in a requirement or document.
- **Implemented:** code exists.
- **Tested:** a repeatable test passed.
- **Deployed:** a specific version is running in the correct account.
- **Connected:** an authenticated end-to-end request succeeded.
- **Production-ready:** all release, security, data, recovery and operational gates passed.

A feature may be implemented but not tested; tested but not deployed; deployed but not connected; or connected but not production-ready.

---

# 21. Production Readiness and Acceptance Criteria

## P0 — Security and live connectivity

- [ ] Dashboard Worker deployed to the dedicated IM THE CEO MCP Cloudflare account.
- [ ] MCP Worker deployed at the approved HTTPS endpoint.
- [ ] Dashboard health and readiness endpoints verified.
- [ ] MCP health and readiness verified where implemented.
- [ ] Authenticated Dashboard-to-MCP request succeeds.
- [ ] Core Turso authenticated read-only health query succeeds.
- [ ] Cloudflare Access allows only exact CEO identity/group and enforces MFA.
- [ ] Anonymous and non-CEO identities are denied.
- [ ] Dashboard service token is unique, least-privileged and independently revocable.
- [ ] Browser receives no MCP, Turso, reviewer or Handler secrets.
- [ ] MCP authorization is server-enforced on every privileged operation.
- [ ] Origin/CSRF controls, secure headers, input validation, rate limits and request-size limits pass tests.
- [ ] Logs redact secrets, OTPs, raw email content and private memory.

## P0 — Governance integrity

- [ ] GM reviewer runtime is executable and authenticated.
- [ ] WQC reviewer runtime is executable, independent and authenticated.
- [ ] Both reviewers approve the same report ID, version and content hash.
- [ ] CEO-reserved approvals cannot be performed by GM, WQC or department agents.
- [ ] Expired, altered or replayed approvals are rejected.
- [ ] Consequential operations have preview, confirmation, idempotency and audit records.
- [ ] Dashboard never displays a local-only approval as authoritative.

## P0 — Email Handler

- [ ] Handler Turso token is installed and database-scoped.
- [ ] Handler readiness returns 200 after dependencies are configured.
- [ ] Dedicated ingress, hash pepper and encryption key are provisioned.
- [ ] MCP Handler identity is aligned between Handler and MCP using a controlled test.
- [ ] Queue and DLQ are configured and tested before enabling the consumer.
- [ ] Independent inbound provider/domain is configured and verified.
- [ ] CEO-owned outbound sender is configured and tested before enabling sends.
- [ ] Case idempotency, encryption, retention and access controls pass.
- [ ] Attachments remain private and undergo human review; malware scanning is added before operational reliance.
- [ ] No automatic substantive reply is sent before required review gates.
- [ ] AI evaluation remains explicitly disabled until implemented and validated.

## P1 — Operational quality

- [ ] Reproducible lockfile-based clean install.
- [ ] Full test suite passes from clean checkout.
- [ ] CI validates Dashboard, MCP Worker, Node stdio server and Handler.
- [ ] Queue retry and DLQ replay procedures are tested.
- [ ] Turso backup and restore are tested.
- [ ] Secret rotation and revocation are documented and tested.
- [ ] Deployment rollback is rehearsed.
- [ ] Dashboard displays freshness and source state.
- [ ] Incident response and retention procedures are approved.
- [ ] Screenshots and deployment evidence are stored in the repository.

**Release decision:** Do not declare production-ready based on successful compilation or a visible login page. Release requires successful live identity, backend, database, governance and end-to-end workflow evidence.

---

# 22. Known Gaps, Risks and Corrective Actions

| Gap / risk | Why it matters | Recommended corrective action |
|---|---|---|
| Dashboard deployment not proven in dated evidence | UI may exist in source but not in target account | Deploy to exact account; capture Worker version and readiness evidence |
| Access policy too broad in historical review | Other company-domain users could be admitted | Restrict to exact CEO identity/group; enforce MFA; run negative tests |
| MCP and Dashboard connectivity unverified | Healthy UI can still have no authoritative data | Run authenticated readiness and real MCP resource/tool calls |
| Core Turso authentication unverified in dated review | Database-backed projection may fail | Test with database-scoped credential from deployed runtime |
| WQC executable agent gap in prior review | Dual-review approval is incomplete without independent WQC execution | Implement/register WQC runtime, isolate credential and test independent review |
| Email Handler readiness gates incomplete | Queue may consume messages before persistence or authorization is safe | Provision secrets and DB token, pass readiness, then attach consumer |
| Independent inbound/outbound provider not verified | Email workflow cannot be treated as live | Configure CEO-owned domain/provider and test end-to-end |
| AI evaluation disabled | Do not advertise AI email review as live | Build evaluation pipeline, safety tests and explicit enablement gate |
| No malware scanning evidenced | Signature checks are not malware detection | Add quarantine scanning and infected-file policy |
| Lockfile/reproducibility concern | CI may resolve different dependency versions | Commit lockfile and use deterministic install |
| stdio/HTTP parity risk | Different transports may expose different tools or rules | Add shared contract tests and transport parity matrix |
| Broad module map vs limited APIs | UI can imply actions that are not implemented | Label read-only, unavailable and planned actions accurately |
| Retention and recovery evidence incomplete | Sensitive records may be retained too long or be unrecoverable | Approve retention schedule, backup/restore and deletion workflows |

---

# 23. Roadmap and Recommended Enhancements

These are recommended next steps, not claims of existing functionality.

## Phase 1 — Secure foundation
- Finish Cloudflare account inventory and deploy the three intended Workers.
- Restrict Access to exact CEO identity and enforce MFA.
- Validate secrets and service identities with positive/negative tests.
- Confirm core and Handler Turso connectivity.
- Establish deployment records, lockfile-based builds and rollback.

## Phase 2 — Governance completion
- Register and validate executable GM and WQC runtimes.
- Complete immutable report version/hash approval.
- Implement consistent audit correlation across Dashboard, MCP and Handler.
- Add mutation preview/confirm/idempotency and replay protection.
- Add role/scope test matrices for every tool.

## Phase 3 — Email production activation
- Establish independent CEO-owned inbound and outbound provider.
- Complete ingress authentication and provider retry handling.
- Enable queue consumer only after readiness and DLQ tests.
- Add malware scanning, attachment quarantine and retention.
- Implement AI evaluation as a separate, measured and reviewable pipeline.
- Enable outbound delivery only after explicit approval workflow and provider tests.

## Phase 4 — Executive intelligence
- Define canonical KPI dictionary, source and calculation rules.
- Add trend analysis with provenance and freshness.
- Add department performance scorecards with clear metric ownership.
- Add risk heatmaps and decision impact summaries.
- Add approved organizational learning with provenance and review dates.

## Phase 5 — Workflow automation
- Add durable job and step state for long-running workflows.
- Support pause, resume, cancel, retry and DLQ replay with authorization.
- Add schedule and event triggers with idempotent execution.
- Ensure automation never bypasses CEO-reserved or legal approval gates.
- Provide execution trace from trigger to final outcome.

## Phase 6 — Operational maturity
- Formalize SLOs, alert thresholds and on-call ownership.
- Test database recovery and backup restoration.
- Add security review and periodic access recertification.
- Maintain architecture decision records and API compatibility policy.
- Conduct periodic role, secret, retention and dependency audits.

---

# 24. Executive Demonstration Script

A credible demonstration should show real, authorized data and explicitly call out unavailable functions.

1. **Authenticate:** open Dashboard through Cloudflare Access and complete CEO identity/MFA flow.
2. **Show overview:** identify source timestamp, data freshness and backend readiness.
3. **Open a department:** show its charter, responsibilities and reporting line from MCP.
4. **Inspect a report:** show version, hash and independent GM/WQC review outcomes.
5. **Open an email case:** show case number, classification, department, event history and attachment references.
6. **Inspect a response draft:** demonstrate that draft and PDF are marked not approved for sending.
7. **Show an approval boundary:** demonstrate that a non-CEO identity cannot perform a CEO-reserved action.
8. **Show audit trail:** correlate request, actor, result and record identifier.
9. **Show service health:** distinguish liveness from readiness and authenticated connectivity.
10. **Close with release status:** state which functions are live, read-only, gated and remaining before production.

Never use seeded sample data without labeling it. Never simulate successful send, approval or workflow execution in a production presentation.

---

# 25. Glossary

| Term | Explanation |
|---|---|
| CEO Command | Executive Dashboard product |
| MCP | Model Context Protocol; structured resource and tool interface |
| Worker | Cloudflare server-side JavaScript/TypeScript runtime |
| Cloudflare Access | Identity-aware access gateway for private applications |
| Turso | Hosted SQLite/libSQL database platform |
| R2 | Cloudflare object storage |
| KV | Cloudflare key-value storage |
| Queue | Asynchronous message delivery and processing service |
| DLQ | Dead-letter queue for messages exhausting retry policy |
| GM | General Manager reviewer/management agent |
| WQC | Work Quality Checker; independent quality reviewer |
| SHA-256 | Cryptographic hash used to bind approvals to exact content |
| Idempotency | Retrying the same operation does not duplicate its effect |
| Least privilege | Each identity receives only permissions required for its role |
| Readiness | Evidence that required dependencies are configured and reachable |
| Liveness | Evidence that a process is responding |
| DIOLE | Organizational learning concept/module referenced by the platform |
| CEO-private memory | Restricted executive memory, not available to department agents by default |
| Source of truth | Authoritative system that owns a record or policy |
| Streamable HTTP | HTTP transport for MCP communication |
| stdio | Standard input/output transport commonly used by local MCP clients |

---

# 26. Repository Reference Index

## Dashboard repository

- README.md — product overview, architecture and status.
- DOCUMENTATION.md — implementation and security documentation.
- MANUAL.md — operator usage and troubleshooting.
- HANDOVER.md — maintainer handover.
- docs/REPOSITORY-ARCHITECTURE-AND-RELEASE-STATUS.md — ownership boundaries and release blockers.
- docs/CEO-DASHBOARD-PRODUCT-SPEC.md — product and UI specification.
- docs/MCP-INTEGRATION.md — Dashboard-to-MCP contract.
- docs/DATA-ACCESS-MATRIX.md — module and data-access mapping.
- docs/PRODUCTION-READINESS-GATE.md — P0/P1 production acceptance.
- docs/EMAIL-REVIEW-PROXY-SECURITY.md — email proxy trust boundary.
- docs/CEO-DASHBOARD-OPERATIONS.md — operational procedures.
- docs/CEO-DASHBOARD-SECURITY-RUNBOOK.md — security and incident procedures.

## MCP repository

- package.json — Node MCP package and scripts.
- src/server/index.ts — Node stdio MCP server.
- cloudflare/worker.js — HTTP MCP Worker implementation.
- cloudflare/README.md — Cloudflare integration guidance.
- email-handler/README.md — canonical CEO Email Handler contract and release gates.
- email-handler/src/index.js — Handler implementation.
- email-handler/wrangler.jsonc — Handler deployment configuration.
- email-handler/tests/ — Handler source tests.

## Canonical repository links

- Dashboard: https://github.com/DevJel/CEO_DASHBOARD-
- MCP: https://github.com/DevJel/IM_THE_CEO_MCP
- Canonical CEO Email Handler: https://github.com/DevJel/IM_THE_CEO_MCP/tree/main/email-handler

---

## Final architectural statement

CEO Command is designed as a governed executive operating environment, not an unrestricted AI operator. The Dashboard provides the executive experience; IM THE CEO MCP owns the rules, identities, tools, approvals and authoritative records; the dedicated Email Handler manages inbound case processing within its own security boundary; and Turso, R2, Queues and Cloudflare Workers provide persistence and execution infrastructure.

The platform is complete only when source code, deployed resources, identity policies, database connectivity, reviewer runtimes, email providers, operational controls and end-to-end tests all agree. Until then, the correct status is the evidence-backed status recorded in the release gate—not an assumed production-ready state.

