# CEO Dashboard — Email Review and Response Integration

## Ownership boundary

The Dashboard is the authenticated CEO-only user interface. The independent Email Handler owns inbound message parsing, private storage, queue processing, categorization, case persistence and response generation. The Dashboard never accesses Turso or R2 directly and never receives the raw email provider credentials.

- Dashboard repository: `DevJel/CEO_DASHBOARD-`
- Dashboard Worker target: `ceo-dashboard`
- Email Handler Worker: `im-the-ceo-email-handler`
- Handler API origin: `https://im-the-ceo-email-handler.imtheceomcp.workers.dev`
- Cloudflare Access team: `imtheceomcp.cloudflareaccess.com`
- Required CEO identity: `admin@ceo.jelvan.space`
- Handler proxy secret binding: `EMAIL_REVIEW_PROXY_TOKEN` from the CEO account Secrets Store

The legacy `workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/` folder is quarantined legacy implementation and is not the CEO runtime.

## Dashboard proxy contract

The Dashboard accepts only authenticated `GET` and `POST` email-review requests. It validates the Cloudflare Access assertion, loads the review proxy token from Secrets Store and forwards the Access assertion and proxy token to the Handler. The Handler independently validates the assertion signature, audience, issuer, expiry and exact CEO email.

Dashboard route prefix `/api/email-review/*` maps to Handler `/api/*`:

| Dashboard route | Handler route | Purpose |
|---|---|---|
| `GET /api/email-review/overview` | `GET /api/overview` | Case counts |
| `GET /api/email-review/review-queue` | `GET /api/review-queue` | Categorized cases and departments |
| `GET /api/email-review/cases/:id` | `GET /api/cases/:id` | CEO-only case details and sanitized body preview |
| `GET /api/email-review/cases/:id/attachments/:index` | Same | Download a private attachment |
| `POST /api/email-review/cases/:id/response-draft` | Same | Generate canonical plain-text and HTML response |
| `POST /api/email-review/cases/:id/pdf-draft` | Same | Generate a PDF from the saved canonical draft |
| `GET /api/email-review/cases/:id/response-pdf` | Same | Download draft-only PDF |
| `GET /api/email-review/ai-playground` | Same | AI pipeline status (currently disabled) |

## Response consistency contract

The Handler stores one canonical response text and SHA-256 hash. The HTML email preview and PDF are both derived from that exact saved draft. The Dashboard must not maintain independent HTML or PDF copy that can drift from the saved response. Attachments are displayed with filename, MIME type and size, and downloaded only through the protected proxy. The Worker does not issue public R2 links.

The standard response contains:
- Case/ticket reference and subject
- Handling department(s)
- Inquiry summary
- Response
- Required documents/actions
- Next steps and expected update
- List of received attachments
- Instruction to reply in the existing thread for the same case
- Draft-only, non-commitment disclaimer

## Agent governance and disabled actions

GM and WQC are autonomous AI agents in CEO MCP, not human email identities. The Dashboard must not expose fake GM/Auditor approval buttons or allow the CEO to bypass missing agent review evidence. Until the executable GM and WQC pipelines are independently tested, the UI is limited to case review, attachment download, response draft generation, HTML preview and PDF draft generation. Outbound sending is disabled.

## End-to-end process

```mermaid
flowchart TD
  A[CEO signs in through Cloudflare Access] --> B[Dashboard Worker validates CEO identity]
  B --> C[Email Review UI]
  C --> D[Dashboard email-review proxy]
  D --> E[Handler validates Access JWT and proxy token]
  E --> F[Case queue and case details]
  F --> G[Display classification, departments and attachments]
  G --> H[Generate canonical response draft]
  H --> I[Plain text + SHA-256]
  I --> J[Branded HTML preview]
  I --> K[Draft-only PDF]
  J --> L[CEO reviews draft]
  K --> L
  L --> M[No outbound send until agent governance and provider gates pass]
```

## Current limitations and release gates

1. Dashboard Worker deployment must be verified; source commit alone is not deployment evidence.
2. Handler Worker deployment and Email Routing rule for `ceo-test@jelvan.space` must be verified.
3. Handler Turso database-scoped token is missing and must be added as `CEO_EMAIL_TURSO_AUTH_TOKEN`.
4. Queue consumer and DLQ retry policy must be enabled only after DB readiness.
5. GM and WQC executable agent review must be complete before approval actions are enabled.
6. An independent CEO-owned outbound provider/domain must be configured before any email reply can be sent.
7. Cloudflare Access MFA enforcement and production E2E evidence must be verified.

**Status: not production-ready until every gate above is completed and verified.**
