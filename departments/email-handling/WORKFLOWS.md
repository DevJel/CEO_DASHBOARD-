# Email Handling Workflows

## A. Inbound case lifecycle

```mermaid
flowchart TD
 A[Inbound message] --> B[Preserve source and message ID]
 B --> C[Validate sender and intent]
 C --> D[Assess privacy, legal, fraud and reputation risk]
 D --> E[Assign department and SLA]
 E --> F[Prepare human-reviewed draft]
 F --> G[Policy and disclosure checks]
 G --> H{Approval required?}
 H -- Yes --> I[Department / HR / Compliance approval]
 H -- No --> J[Authorized department owner review]
 I --> K{Approved?}
 J --> K
 K -- No --> L[Hold, reject or escalate with reason]
 K -- Yes --> M[Send using department alias]
 M --> N[Record delivery and audit event]
 N --> O[Owner confirms closure]
```

1. Inbound connector stores the original message reference and a content hash; raw content is not copied into logs.
2. Sender identity and request purpose are assessed.
3. A deterministic rule set proposes department, priority and escalation flags. AI suggestions are advisory.
4. Case owner reviews the proposed routing and SLA.
5. A draft is generated using approved templates.
6. Compliance checks disclosure, recipients, attachments, footer and signature.
7. The authorized department owner approves. HR and Compliance approvals are mandatory for employment verification release.
8. Outbound send is idempotent and records provider message ID and outcome.
9. Case closure requires a resolution code and audit event.

## B. Employment verification gate

```mermaid
flowchart TD
 A[Verification request] --> B{Requester and purpose verified?}
 B -- No --> X[REJECTED]
 B -- Yes --> C{Consent valid or legal requirement validated?}
 C -- No --> X
 C -- Yes --> D{Document integrity failed?}
 D -- Yes --> Y[REJECTED]
 D -- Uncertain --> Z[MANUAL REVIEW]
 D -- Clear --> E{Authenticity established?}
 E -- Failed --> X
 E -- Uncertain --> Z
 E -- Verified --> F{HR and Compliance approve?}
 F -- No --> Z
 F -- Yes --> G[Release allowlisted fields only]
 G --> H[Audit evidence and close]
```

A release decision is bound to the case ID, employee subject, requester, purpose, consent/legal-basis evidence, document hashes, exact field allowlist, policy version, HR reviewer, Compliance reviewer and approval timestamp. Any change to recipient, purpose, consent scope or requested fields invalidates prior approval and requires reassessment.

## C. Priority and SLA

- Critical: 15 minutes.
- High: 60 minutes.
- Medium: 240 minutes.
- Low: 1,440 minutes.

The configured calendar/timezone is an operational setting and must be explicitly selected before SLA automation is enabled. Do not silently assume 24/7 coverage. Escalate overdue critical cases immediately.

## D. Mandatory escalations

Legal threat, regulatory concern, privacy risk, reputational risk, executive involvement, fraud indicator and authenticity concern trigger escalation. A case can have more than one escalation reason. Escalation does not imply guilt or a final determination.

## E. Human approvals

Approval records must identify the reviewer, authenticated role, timestamp, policy version, exact case version and exact content/document hashes. A reviewer cannot approve their own conflicting action where separation of duties is required. Browser-submitted role names are never trusted.

## F. External communication

- Use only the relevant department alias.
- Do not expose EHT, AI, queue, internal reviewer or routing details.
- Never send a draft without the required approval.
- Verify recipients and attachments before send.
- Use the approved signature and footer.
- Do not state that verification is complete until the required evidence and approvals exist.
