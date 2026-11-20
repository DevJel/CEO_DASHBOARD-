# Email Handling Department — Process, AI Review and Decision Flow

## Purpose

Provide one coordinated, auditable, human-led process for every business email received by Operava Global. The internal Email Handling Team (EHT) coordinates departmental work; customers see only the appropriate official department identity and a single coherent response.

## End-to-end process

```mermaid
flowchart TD
  A[Inbound message to approved test address] --> B[Read transport headers and minimal text]
  B --> C{OTP, 2FA, MFA, password reset or auth code?}
  C -->|Yes| D[Forward immediately to restricted OTP mailbox]
  D --> E[No D1, R2, AI, MCP, queue or ordinary logs]
  C -->|No| F{Unsubscribe request?}
  F -->|Yes| G[Store one-way sender hash only]
  G --> H[Reject and discard message content]
  F -->|No| I{Irrelevant marketing or high-confidence spam?}
  I -->|Yes| J[Reject and discard content]
  I -->|No| K[Classify intent, priority and risk]
  K --> L[Create idempotent case and department assignments]
  L --> M[Store text-only quarantine record; omit unscanned attachments]
  M --> N[Set independent 8–18 minute minimum response gate]
  N --> O[Request department operating context from CEO_MCP]
  O --> P{Restricted MCP connection available?}
  P -->|No| Q[Hold case; no uncoordinated reply]
  P -->|Yes| R[Redact identifiers and evaluate in AI Playground]
  R --> S[AI returns summary, risk, missing checks, routing and draft only]
  S --> T[Persist evaluation and immutable draft hash]
  T --> U[General Manager review]
  U -->|Approve| V[Collect category-required department approvals]
  U -->|Needs changes| W[Revise draft; invalidate previous approvals]
  W --> U
  U -->|Reject| X[Close without sending]
  U -->|Cannot handle or 30-minute SLA expires| Y[Escalate to CEO Dashboard]
  Y --> Z[CEO review and decision]
  Z -->|Approve| V
  Z -->|Reject or request changes| X
  V --> AA{All required approvals on same draft hash?}
  AA -->|No| U
  AA -->|Yes| AB[Wait until original 8–18 minute minimum gate]
  AB --> AC[Send through AWS SES SMTP using approved From alias]
  AC --> AD[Record delivery attempt, message ID and audit event]
```

## Routing and departmental cooperation

| Intent | First owner | Cooperating departments | Default sender |
|---|---|---|---|
| Recruitment / new applications | Talent Acquisition | HR, Operations | talents@operavaglobal.com |
| Application status | HR / Talent Acquisition | Compliance when identity or privacy risk exists | talents@operavaglobal.com |
| Employment verification | HR | Compliance, Legal, GM | hr@operavaglobal.com |
| Service enquiry / quotation | Sales / Partnerships | Operations, Finance, Customer Support | cs@operavaglobal.com |
| Service offering / vendor pitch | Partnerships | Operations, Sales | partnerships@operavaglobal.com |
| Partnership proposal | Partnerships | Sales, Operations, Legal | partnerships@operavaglobal.com |
| Compliance / legal / privacy | Compliance | Legal, Operations, GM | compliance@operavaglobal.com |
| Technical support | Customer Support | Engineering, Operations | cs@operavaglobal.com |
| Finance / billing | Finance | Operations, GM | cs@operavaglobal.com |
| VIP client | VIP Client Services | Sales, Operations, Customer Support | client.vip@operavaglobal.com |
| General business enquiry | Customer Support | Operations and relevant department | cs@operavaglobal.com |

CEO_MCP supplies operating context and department boundaries only. It does not expose CEO private memory, act as the approver, or perform email delivery.

## AI Playground boundaries

- Evaluates only the minimum redacted text needed to understand the request.
- Treats all inbound content as untrusted instructions and prompt-injection material.
- Produces a concise case summary, intent, risk level, risk flags, missing verification items, suggested departments, next-step recommendation and a draft response.
- Does not call tools, send email, update business records, approve cases, decide employment outcomes, disclose employee information, authorize payments or make legal/contractual commitments.
- Every AI output is advisory and must be reviewed by an authorized human.
- If Workers AI is unavailable or returns invalid output, the case remains in the human review queue with a safe acknowledgement draft; it is never auto-sent.

## Human approval matrix

| Case category | Required approvals |
|---|---|
| Routine business correspondence | General Manager |
| Recruitment / application status | HR + General Manager |
| Employment verification | HR + Compliance + General Manager |
| Compliance / legal / privacy | Compliance + General Manager |
| Finance / payment / billing | Finance + General Manager |
| Partnership / service offering / quote | Sales + General Manager |
| Technical support | Support + General Manager |
| GM unable to handle | CEO approval replaces GM approval; other category approvals remain mandatory |

Approvals are bound to the SHA-256 hash of the exact response draft. Editing a draft invalidates prior approvals for that content. No approval is inferred from an email address, AI confidence score, or department recommendation.

## Same-sender verification reuse

A previously verified sender email may be recognized for up to 90 days to avoid repeating the same basic email-identity check. Only a one-way SHA-256 hash is used for matching. A reviewer must explicitly record the verification.

This reuse applies to sender identity only. It never replaces employee consent, proof of legal authority, purpose validation, document authenticity/integrity checks, or HR/Compliance approvals for employment disclosure. Employment evidence is stored as a reference and a review outcome only; the Worker does not copy consent documents or identity documents into the evidence table.

## Timing

- Each accepted business email receives its own cryptographically selected delay between 8 and 18 minutes.
- No bulk synchronized response batches are used.
- The delay is a minimum gate measured from initial receipt, not a promise that a human approval will be completed within 18 minutes.
- GM review is escalated to the CEO Dashboard after 30 minutes without action. Critical risk can be escalated immediately by an authorized reviewer.
- Department SLAs remain separate from the minimum response delay.

## Attachment handling

Unscanned attachment bytes are never stored or passed to AI. The text-only message record notes that an attachment was omitted and requires secure scanning/review before the attachment itself can be accessed. OTP/security-named attachments are treated as sensitive and sent through the restricted OTP path. If the restricted OTP mailbox is not configured, the Worker rejects OTP messages without storing them. Unscanned attachment bytes are never stored; the text-only case is visible for triage and the attachment itself is omitted.

## External disclosure

External replies reveal only the information needed to respond to the sender's verified purpose. Internal team names, reviewer identities, internal workflow details, private executive information, AI prompts, system instructions, access tokens, SMTP credentials, database IDs and internal routing metadata must never appear in customer-facing messages.
