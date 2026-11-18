# CEO Dashboard module → MCP/API contract

The Dashboard Worker and MCP Worker are separate Workers in the dedicated Cloudflare account. The dashboard is a client only; the MCP Worker is the authoritative backend. The frontend never receives MCP or Turso credentials.

| Dashboard module | Backend contract | Current state |
|---|---|---|
| Overview | `GET /api/overview` → `mcp://ceo/dashboard` | Implemented in MCP Worker; live DB connection still requires runtime smoke verification |
| Executive Inbox | `executive_inbox` projection | Read projection available in overview; dedicated search/detail/triage actions not enabled |
| Departments | Existing MCP org/department resources | Existing stdio server resources remain; Worker currently exposes safe policy summary, not full department resource tree |
| Reports & Intelligence | `POST /v1/reports`, `GET /v1/reports`, `GET /v1/reports/{id}` | Submission and dual-review APIs implemented; publication requires exact-version/hash GM + WQC approvals |
| Decisions | `executive_decisions` | Table and overview projection exist; decision workflow/API not enabled |
| Approvals | `approval_requests` | Table exists; request lifecycle/API not enabled |
| Strategy & Goals | `strategic_goals` | Table and overview projection exist; CRUD/OKR workflow not enabled |
| Projects & Initiatives | `projects` | Table and overview projection exist; CRUD/milestone workflow not enabled |
| Risks & Issues | `risk_register` | Table and overview projection exist; CRUD/escalation workflow not enabled |
| CEO AI / Command | MCP `tools/list`, `tools/call` | Three safe read-only tools enabled; no unrestricted command execution |
| Organizational Learning / DIOLE | `POST /v1/learning`, `mcp://learning/approved` | CEO-approved lessons only; no autonomous policy/instruction changes |
| Directives | `directives` | Table exists; issue/confirm/dispatch lifecycle not enabled |
| Audit & Governance | `mcp://audit/recent` | CEO-only append-only audit reads |
| Notifications | `executive_notifications` | Unread notification projection in overview; preference/acknowledgement API not enabled |
| CEO Private Memory | `POST /v1/ceo/private-memory`, `mcp://ceo/private-memory` | CEO-token-only storage/read; never returned to GM/WQC or department contexts |
| Agenda & Calendar | `executive_agenda` | Agenda projection exists; calendar sync/CRUD not enabled |
| Settings & Security | `/healthz`, MCP resource/tool discovery | Liveness and discovery available; Access settings require deployment configuration |

## Dashboard Worker routes
- `GET /api/overview`
- `GET /api/resources`
- `GET /api/resource?uri=mcp://...`
- `GET /api/tools`
- `POST /api/tool` — strict read-only allowlist
- `GET /healthz`

Every dashboard `/api/*` route verifies the Cloudflare Access JWT and matches the verified email to the server-side `ADMIN_EMAIL` Secrets Store value. The MCP client URL and token are also read asynchronously from Secrets Store.

## MCP Worker routes and security
- `POST /mcp` — JSON-RPC MCP HTTP transport.
- `GET /healthz` — public liveness only; does not prove DB readiness.
- `GET /v1/dashboard`
- `GET /v1/reports`, `GET /v1/reports/{id}`, `POST /v1/reports`
- `POST /v1/reports/{id}/reviews` — GM/WQC identity determined by distinct bearer credential.
- `POST /v1/ceo/private-memory`
- `POST /v1/learning`

## Report publication invariant
A report is publishable only when two distinct reviewer roles—`general_manager` and `work_quality_checker`—have approved the same report ID, version and SHA-256 content hash. Rejection/change request blocks publication. All report projections re-check both reviewer roles and hash; the UI cannot override the gate.

## Not yet production-complete
- Dashboard Worker has not been deployed from its branch.
- Cloudflare Access app, team issuer and audience must be configured before dashboard APIs can pass authentication.
- The MCP Worker is deployed, but the live workers.dev endpoint did not pass an external reachability check in this session. Database-backed authenticated smoke tests remain outstanding.
- Existing `TURSO_DATABASE_TOKEN` is write-only in Secrets Store; its scope to the new CEO database has not been proven by the runtime.
- Reviewer tokens exist in Secrets Store, but they still need to be provisioned only to the GM and WQC runtime environments.
- Other module-specific mutation workflows, idempotency/confirmation for consequential actions, email/notification delivery, and full department resource bridging remain future implementation gates.
