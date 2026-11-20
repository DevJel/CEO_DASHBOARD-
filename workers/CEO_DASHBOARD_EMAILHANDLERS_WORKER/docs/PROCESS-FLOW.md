# Email Handling Department — Process and coordination

## End-to-end process

```mermaid
flowchart TD
  A[hello@testing.operavaglobal.com] --> B[Cloudflare Email Routing]
  B --> C[CEO_DASHBOARD_EMAILHANDLERS_WORKER]
  C --> D{OTP, MFA, recovery or authentication code?}
  D -->|Yes| E[Forward to restricted OTP mailbox]
  E --> F[No Turso, R2, AI, MCP, queue or ordinary logs]
  D -->|No| G{Unsubscribe or irrelevant marketing?}
  G -->|Yes| H[Hash sender, suppress, reject and discard content]
  G -->|No| I[Classify and assign departments]
  I --> J[Create idempotent case in Turso]
  J --> K[Text-only R2 quarantine; omit unscanned attachments]
  K --> L[Random independent 8–18 minute minimum delay]
  L --> M[Fetch department context from CEO_MCP]
  M --> N{MCP ready?}
  N -->|No| O[Hold case]
  N -->|Yes| P[Load exact-thread or separate related seven-day memory]
  P --> Q[Redact and evaluate in AI Playground]
  Q --> R[AI summary, risk, checks and draft only]
  R --> S[General Manager review]
  S -->|Approve| T[Required department reviewers]
  S -->|Needs changes| U[Update draft and invalidate old approvals]
  U --> S
  S -->|Reject| V[Close without sending]
  S -->|Unavailable or SLA timeout| W[CEO Dashboard approval]
  W -->|Approve| T
  W -->|Reject| V
  T --> X{All approvals match exact draft hash?}
  X -->|No| S
  X -->|Yes| Y[Wait until individual delay gate]
  Y --> Z[AWS SES SMTP, department From identity]
  Z --> AA[Record provider message ID and audit event]
  AA --> AB[Refresh seven-day safe memory]
```

## Department routing

| Category | Primary owner | Cooperation | From identity |
|---|---|---|---|
| Careers / applications | Recruitment | HR, Operations | talents@operavaglobal.com |
| Application status | HR / Recruitment | Compliance when needed | talents@operavaglobal.com |
| Employment verification | HR Document Controller | HR, Compliance, Legal | hr@operavaglobal.com |
| Services / quotation | Partnerships / Sales | Operations, Finance, Support | cs@operavaglobal.com |
| Service offerings | Partnerships | Operations, Sales | partnerships@operavaglobal.com |
| Partnerships | Partnerships | Sales, Operations, Legal | partnerships@operavaglobal.com |
| Compliance / privacy | Compliance | Legal, Operations, GM | compliance@operavaglobal.com |
| Technical support | Customer Support | Engineering, Operations | cs@operavaglobal.com |
| Finance | Finance | Operations, GM | finance@operavaglobal.com |
| VIP client | Client Executive Support | Sales, Operations, Support | client.vip@operavaglobal.com |
| General | Customer Service | Relevant department | cs@operavaglobal.com |

CEO_MCP supplies operating context and department boundaries only. It does not expose CEO private memory, approve cases or send email. The email Worker coordinates all department IDs in one authenticated request and creates separate department assignments in Turso.

## AI and approval rules

AI evaluates redacted content, treats external email and memory as untrusted data, and produces a summary, intent, risk, missing checks, suggested departments, next step and draft. It has no tools, cannot update business records, approve, disclose employee information or send.

GM is first reviewer. If GM marks unavailable or the review SLA expires, CEO Dashboard receives the escalation. Required HR, Compliance, Finance, Sales or Support approvals remain mandatory. Every approval is tied to the exact draft hash; any edit resets approval.

## Memory and threading

- The Worker checks References and In-Reply-To before treating a message as a continuation.
- Exact thread memory is used first.
- A semantically related inquiry from the same sender within seven days is passed as separate context only; it does not merge cases or facts.
- Memory stores a short redacted summary and safe subject terms and is deleted after seven days.
- A reviewer-verified sender email may be reused for basic email identity for up to 90 days. This does not establish employee consent or legal authority.

## OTP and unsubscribe isolation

OTP and authentication messages are forwarded immediately to a restricted mailbox. They bypass storage, AI, MCP, normal queues and reviewer workflow. If the mailbox is not configured, they are rejected without storage. Unsubscribes and irrelevant marketing are suppressed/rejected; message content is discarded.

## Documents and external replies

Generated documents are PDF only, unsigned, carry a unique reference number and have a public verification endpoint with an unguessable token. External replies include the department persona and the standard instruction to reply in the same thread for the same issue or start a new email for an unrelated issue. Internal MCP, reviewer, credential and database details are never exposed.
