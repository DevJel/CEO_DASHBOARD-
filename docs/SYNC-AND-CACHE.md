# CEO Dashboard — Cache and Synchronization Contract

## No duplicated work
- One JSON-RPC call per MCP operation; no initialize/initialized round-trip for the stateless Worker transport.
- Dashboard Worker uses an isolate-level single-flight cache keyed by Access subject and resource.
- Browser uses a five-second in-memory cache and a promise map for concurrent identical GETs.
- Navigation generation IDs prevent late responses from replacing a newer view.
- No automatic polling timer is installed. Refresh is explicit.
- Future writes must invalidate related read-cache entries and use Idempotency-Key on the MCP API.

## Cache matrix
| Data | Worker cache | Browser memory | HTTP cache |
|---|---:|---:|---:|
| Overview projection | 4 sec | 5 sec | private, short revalidation |
| Resource metadata | 5 sec | 5 sec | private, short revalidation |
| MCP tool registry | 30 sec | 5 sec | private, short revalidation |
| CEO private memory | 1 sec, subject-keyed | Disabled | private, no-store |
| Readiness | No cache | No cache | no-store |
| Dashboard HTML shell | No cache | N/A | no-store |

## Isolation rules
- All worker-cache keys include the verified Access subject.
- Browser cache exists only in page memory; no localStorage, sessionStorage, IndexedDB, Cache API or service-worker persistence.
- No shared CDN cache is used for executive data.
- Private memory is not part of the overview and uses no-store.
- Responses include ETag where browser revalidation is permitted.
- Cache TTL is the maximum intended freshness lag. Explicit refresh bypasses the browser memory cache.

## Readiness
- /healthz checks liveness only.
- /readyz checks Secrets Store resolution and downstream MCP/database readiness.
- /api/readiness repeats the check inside the CEO Access session.
- A green indicator is shown only after an actual successful check. A live Worker with a failed database is not ready.
