# CEO Dashboard — Data Access and Module Map

The browser never receives MCP, Turso, GM or WQC credentials. All protected endpoints require a valid Cloudflare Access JWT and a server-side CEO email match.

| Dashboard module | Data source | Access/cache |
|---|---|---|
| Overview | mcp://ceo/dashboard | CEO only; bounded projection |
| Executive Inbox | overview.data.inbox | CEO only; subject/priority/status only |
| Departments | `mcp://organization/departments` | CEO-only read-only directory; department-level private records are not aggregated |
| Reports | mcp://reports/approved and mcp://reports/pending | CEO; pending reports require GM/WQC review |
| Decisions | overview.data.decisions | CEO only; metadata projection |
| Approvals | mcp://reports/pending | CEO read-only |
| Strategy & Goals | overview.data.goals | CEO only; metadata projection |
| Projects | overview.data.projects | CEO only; metadata projection |
| Risks | overview.data.risks | CEO only; metadata projection |
| CEO AI / Command | MCP tools/list | Approved read-only tool list |
| DIOLE | mcp://learning/approved | Approved lessons only |
| Directives | `mcp://directives/recent` | CEO-only read-only register; issue/dispatch/edit actions remain disabled |
| Audit & Governance | mcp://audit/recent | CEO only |
| Notifications | overview.data.notifications | CEO only; unread metadata |
| CEO Private Memory | mcp://ceo/private-memory | CEO only; no-store |
| Agenda & Calendar | overview.data.agenda | CEO only; metadata projection |
| Settings & Security | /api/readiness | Access-authenticated readiness |

Only the MCP backend can determine approval state. The dashboard cannot create or override approvals.
