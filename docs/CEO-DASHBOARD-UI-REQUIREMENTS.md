# CEO Dashboard — UI & Functional Requirements

This is the CEO's executive command interface for the separate CEO MCP. The MCP is authoritative for CEO memory, organization, departments, reports, review gates, approvals, decisions, directives, policies, permissions, learning and audit. The dashboard is a client only.

## Navigation / modules

1. **Overview / Executive Command Center**
   - Company health, KPI snapshots, department status, priorities, critical alerts, escalation count, reports awaiting release, CEO decision queue, approvals, GM and WQC review status, goal/project progress, risk heatmap, recent verified activity, quick command input.
   - Cards link to their filtered detail screens. Display timestamp, source, freshness, stale/offline state.

2. **Executive Inbox**
   - Unified incoming reports, requests, escalations, decisions, alerts, recommendations, questions, notifications.
   - Search/filter by category, department, priority, status, date; read/unread, archive, pin, add CEO note, assign follow-up, delegate, reply/issue directive where authorized, track SLA/deadline.
   - Inbox actions must have explicit confirmation for consequential actions.

3. **Departments & Organization**
   - Org chart; department directory; mandate; head; reporting lines; authorized personnel/agents; KPIs; goals; workload; work queues; completed/pending work; blockers; reports; incidents; directives; history.
   - Department details remain isolated according to MCP authorization. CEO organization-wide view is read-through, not a merged department memory.

4. **Reports & Intelligence**
   - Daily/weekly/monthly, department, operations, financial, HR, recruitment, client, incident, project, risk, strategic and ad hoc reports.
   - Report detail: reporting period, source, author, version, generated timestamp, summary, metrics, findings, recommendations, evidence, risks, GM review, WQC review, review metadata and CEO disposition.
   - Status filters: draft, pending review, rejected/needs revision, approved/released, superseded, archived.
   - Show approval only when MCP returns verifiable approval metadata bound to the same report version/content hash. Never infer or fabricate reviews. Unreviewed reports are clearly marked and must not be presented as verified.

5. **CEO Decisions**
   - Decision queue and register; context/problem, options, recommendation, rationale, risk, impact, urgency, deadline, evidence, decision owner and status.
   - CEO actions: approve, reject, defer, request more information, request revised proposal, delegate within authority, set conditions, comment.
   - Track implementation owner, due date, completion and outcomes. Preserve immutable decision history.

6. **Approvals & Authorization Queue**
   - Budget/spend, hiring, recruitment exception, operational exception, project launch, policy, contract/commitment, client escalation, automation/system change, high-impact agent action.
   - Requester, justification, amount/impact, authority, risk, evidence, approvers and history.
   - Approve/reject/return/request info/approve with conditions. Require confirmation and enforce permissions/limits in MCP.

7. **Strategy & Goals**
   - Company mission/vision, strategic pillars, annual/quarterly goals, OKRs, KPI targets, milestones, progress, accountable owner, dependencies, risks, alignment map and review cadence.
   - Goal changes are versioned and auditable. Avoid inventing goals or metrics.

8. **Projects & Initiatives**
   - Portfolio view, project detail, sponsor, owner, status, scope, milestones, timeline, budget (when permitted), dependencies, deliverables, risks, issues, decisions, activity, team and progress.
   - Filter by department, priority, health, owner, deadline. Escalate overdue or blocked work.

9. **Risks, Issues & Incidents**
   - Risk register, operational issues, incidents, mitigations, likelihood/impact, severity, owner, status, due date, controls, evidence, linked department/project/report/decision.
   - Escalation rules, incident timeline, resolution, postmortem and lessons. Clearly separate active incidents from historical items.

10. **CEO AI / Command Interface**
    - Conversational command interface to the CEO MCP with context, command history, streaming/thinking indicator, cancellation, retry, feedback and citations/source records.
    - Suggested prompts: summarize today, explain a KPI change, compare department reports, identify top risks, prepare decision brief, draft directive.
    - Commands must display intent, affected scope, and whether they are read-only, draft, or consequential. Consequential operations require preview and explicit confirmation. Only approved MCP tools are exposed; no arbitrary tool access, secrets, raw policy editing or unrestricted MCP proxy.

11. **Organizational Learning / DIOLE**
    - Decision outcome tracking, approved lessons, recurring patterns, recommendations, learning review, lesson provenance, confidence, approval status, version and related decisions/projects.
    - CEO-private memory controls are separate from organization-wide approved lessons.
    - No autonomous changes to system instructions, policy, permissions, workflow or agent behavior. Learning proposals require review/approval and auditable promotion.

12. **Directives & Executive Actions**
    - CEO instructions, recipients, scope, priority, due date, deliverables, acknowledgement, progress, response, escalation, closure.
    - Draft, preview, confirm, send; status and audit history. Support targeted department/role assignments; verify authorization and prevent accidental broadcast.

13. **Audit & Governance**
    - Immutable event timeline: login/session, report views, decision/approval/directive actions, changes, delegated access, learning approvals, failed/blocked actions.
    - Filter by actor, action, resource, department, severity and date. Export only with authorization. Include request/correlation IDs and integrity metadata.
    - Audit viewer is read-only. Never expose secrets or sensitive tokens.

14. **Notifications & Follow-up**
    - In-app notifications for critical alerts, escalations, due/overdue actions, reports released, review failures, approvals, decision deadlines, project/risk changes.
    - Preferences, quiet hours, channel preferences (only configured channels), digest settings, mark read, snooze, follow-up tracking. Do not duplicate scheduled reports or create noisy repeated notifications.

15. **CEO Personal Memory / Profile**
    - CEO preferences, decision style, priorities, private notes, relevant context, memory provenance and review controls.
    - Private CEO memory must not be exposed to departments/agents. Distinguish user-provided, inferred, approved and stale memory. Provide correction/forget requests handled by the MCP.

16. **Executive Calendar / Agenda**
    - Upcoming deadlines, decision dates, review cycles, milestones, meetings/events only when connected and authorized.
    - Agenda, overdue items and conflicts. Calendar integrations are optional and connector-based.

17. **Settings & Security**
    - CEO identity/profile; session/device status; MFA/Access status; connected systems; MCP connection health; authorization/permissions overview; notification settings; UI preferences (theme, density, timezone).
    - Connection diagnostics should show health/last successful check and sanitized errors, never credentials.
    - Admin/security changes should be routed to a dedicated secure MCP administration workflow and are not available as unrestricted dashboard controls.

## Shared UI requirements

- Responsive desktop/tablet/mobile layouts; compact mobile navigation.
- Persistent shell with reusable header, sidebar, page title, breadcrumbs, panels, filters, status chips, tables, detail drawers and confirmation dialogs.
- Charcoal/dark-gray premium theme with orange accent; optional accessible light theme if fully contrast-tested.
- Loading overlays/blur that preserve page layout; never blank panels. Retry, cancel when safe, close non-blocking overlay; accessible progress announcements.
- Empty, loading, stale, error, offline, unauthorized and partial-data states for every module.
- Search, filters, sorting, pagination, saved views and clear filters where data volume warrants.
- Keyboard accessibility, screen-reader labels, focus handling, reduced-motion preference, WCAG contrast.
- No fake metrics, fake approvals, fake data in production, silent errors or misleading connection indicators.
- Sensitive data minimized; role/permission filtering enforced server-side; no secrets in browser, logs, URLs or local storage.
- Mutating action UX: draft -> preview -> confirm -> submitted -> result; idempotency and audit correlation where supported.
- Display data provenance, source, timestamp, freshness and version when applicable.

## Backend/API prerequisites (MCP-authoritative)

Dashboard modules require documented MCP resources/tools and typed schemas for: overview; inbox; departments; reports and review evidence; decisions; approvals; goals/OKRs; projects; risks/incidents; CEO command; DIOLE; directives; audit; notifications; memory; agenda; settings/health.

Each endpoint/resource must have explicit permission scope, pagination/filter contracts, error schema, versioning, audit policy and freshness semantics. Dashboard cannot assume unsupported resources exist. Build feature screens in unavailable/disabled state until a real MCP contract is implemented; never substitute mock data in production.

## Release acceptance checklist

- CEO-only authentication and MFA/Access policy; signed assertion validation; server-side authorization on every API route.
- MCP client credential is dashboard-specific and least-privileged; secrets stored in Worker secrets only.
- MCP HTTP transport and resource/tool schemas are live and tested; no stdio-only connection.
- GM and WQC runtime review gates enforce same report version/hash across every read/notification/export/cache path.
- No UI action bypasses MCP authority.
- Typecheck/build and automated tests pass; deployment preview and end-to-end tests pass.
- Security tests: unauthorized access, JWT expiry/audience/issuer, injection, CSRF where applicable, XSS, redirects, secret leakage, rate limits, error sanitization, audit integrity.
- Responsive/accessibility and failure-state tests.
- Production uses no seed/mock records; every metric is sourced and timestamped.
