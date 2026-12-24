import { CeoActionError, CeoActionStore, defaultCeoActionStore } from "./ceo-actions.js";
import { json } from "./http.js";
import { hasUnsafeObjectKeys, isJsonContentType, sanitizePublicError } from "./security-validators.js";

const ID_PART = /^[A-Za-z0-9-]{8,64}$/;

async function readJsonObject(request: Request, maxBytes = 16384): Promise<Record<string, unknown>> {
  if (!isJsonContentType(request)) {
    throw new CeoActionError("Content-Type must be application/json.", 415, "UNSUPPORTED_MEDIA_TYPE");
  }
  const raw = await request.text();
  if (raw.length > maxBytes) {
    throw new CeoActionError("Request body too large.", 413, "PAYLOAD_TOO_LARGE");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CeoActionError("Invalid JSON request.", 400, "INVALID_JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || hasUnsafeObjectKeys(parsed)) {
    throw new CeoActionError("Request body must be a valid JSON object.", 400, "INVALID_JSON");
  }
  return parsed as Record<string, unknown>;
}

export async function handleCeoActionRoute(
  request: Request,
  url: URL,
  actor: string,
  requestId: string,
  mode: "local_governed_workspace" | "authenticated_worker",
  store: CeoActionStore = defaultCeoActionStore
): Promise<Response | null> {
  const p = url.pathname;
  if (!p.startsWith("/api/ceo/")) return null;

  try {
    // Summary & collection reads (CEO private memory intentionally excluded from /state).
    if (p === "/api/ceo/state" && request.method === "GET") {
      return json({ mode, ...store.getSummary() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/approvals" && request.method === "GET") {
      return json({ mode, items: store.listApprovals() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/decisions" && request.method === "GET") {
      return json({ mode, items: store.listDecisions() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/directives" && request.method === "GET") {
      return json({ mode, items: store.listDirectives() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/reports" && request.method === "GET") {
      return json({ mode, items: store.listReports() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/inbox" && request.method === "GET") {
      return json({ mode, items: store.listInbox() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/risks" && request.method === "GET") {
      return json({ mode, items: store.listRisks() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/learning" && request.method === "GET") {
      return json({ mode, items: store.listLearning() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/memory" && request.method === "GET") {
      return json({ mode, scope: "ceo_private", items: store.listPrivateMemory() }, 200, {}, requestId);
    }
    if (p === "/api/ceo/audit" && request.method === "GET") {
      const items = await store.listAuditAsync({
        resourceType: url.searchParams.get("resourceType") || undefined,
        outcome: url.searchParams.get("outcome") || undefined,
        search: url.searchParams.get("search") || undefined
      });
      return json({ mode, items }, 200, {}, requestId);
    }
    if (p === "/api/ceo/audit/verify" && request.method === "GET") {
      const verification = await store.verifyAuditChain();
      return json({ mode, ...verification }, 200, {}, requestId);
    }
    if (p === "/api/ceo/security" && request.method === "GET") {
      const verification = await store.verifyAuditChain();
      return json(
        {
          mode,
          controls: [
            { id: "csp_nonce", label: "Strict nonce-based script and style policy", status: "enforced" },
            { id: "origin_guard", label: "Same-origin request verification on writes", status: "enforced" },
            { id: "content_type", label: "Strict JSON media type and payload bounds", status: "enforced" },
            { id: "rate_limit", label: "Sliding-window rate limiting on API routes", status: "enforced" },
            { id: "hash_binding", label: "SHA-256 artifact binding and idempotency keys", status: "enforced" },
            { id: "audit_chain", label: "Tamper-evident SHA-256 audit hash chain", status: verification.valid ? "verified" : "alert" },
            { id: "dual_review", label: "GM and WQC dual-review report release gate", status: "enforced" },
            { id: "memory_isolation", label: "CEO private memory excluded from summaries and audit logs", status: "enforced" },
            { id: "no_browser_storage", label: "Zero browser persistence for executive records", status: "enforced" }
          ],
          auditChain: verification
        },
        200,
        {},
        requestId
      );
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed." }, 405, {}, requestId);
    }

    // Approvals
    if (p === "/api/ceo/approvals") {
      const body = await readJsonObject(request);
      const result = await store.createApproval(body, actor, requestId);
      return json({ mode, ...result }, result.replayed ? 200 : 201, {}, requestId);
    }
    let m = p.match(/^\/api\/ceo\/approvals\/([^/]+)\/decide$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const result = await store.decideApproval(m[1], body, actor, requestId);
      return json({ mode, ...result }, 200, {}, requestId);
    }

    // Decisions
    if (p === "/api/ceo/decisions") {
      const body = await readJsonObject(request);
      const result = await store.createDecision(body, actor, requestId);
      return json({ mode, ...result }, result.replayed ? 200 : 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/decisions\/([^/]+)\/decide$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const result = await store.decideDecision(m[1], body, actor, requestId);
      return json({ mode, ...result }, 200, {}, requestId);
    }

    // Directives: draft -> preview -> issue -> close
    if (p === "/api/ceo/directives") {
      const body = await readJsonObject(request);
      const result = await store.createDirective(body, actor, requestId);
      return json({ mode, ...result }, result.replayed ? 200 : 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/directives\/([^/]+)\/preview$/);
    if (m && ID_PART.test(m[1])) {
      const item = store.previewDirective(m[1], actor, requestId);
      return json({ mode, item }, 200, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/directives\/([^/]+)\/issue$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const result = store.issueDirective(m[1], body, actor, requestId);
      return json({ mode, ...result }, 200, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/directives\/([^/]+)\/close$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const item = store.closeDirective(m[1], body, actor, requestId);
      return json({ mode, item }, 200, {}, requestId);
    }

    // Reports & CEO disposition
    if (p === "/api/ceo/reports") {
      const body = await readJsonObject(request, 24000);
      const item = await store.createReport(body, actor, requestId);
      return json({ mode, item }, 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/reports\/([^/]+)\/disposition$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const item = store.ceoReportDisposition(m[1], body, actor, requestId);
      return json({ mode, item }, 200, {}, requestId);
    }

    // Executive Inbox
    if (p === "/api/ceo/inbox") {
      const body = await readJsonObject(request);
      const item = store.createInboxItem(body, actor, requestId);
      return json({ mode, item }, 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/inbox\/([^/]+)\/triage$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const item = store.triageInboxItem(m[1], body, actor, requestId);
      return json({ mode, item }, 200, {}, requestId);
    }

    // Risks & Incidents
    if (p === "/api/ceo/risks") {
      const body = await readJsonObject(request);
      const item = await store.createRisk(body, actor, requestId);
      return json({ mode, item }, 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/risks\/([^/]+)\/transition$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const item = store.transitionRisk(m[1], body, actor, requestId);
      return json({ mode, item }, 200, {}, requestId);
    }

    // DIOLE Organizational Learning
    if (p === "/api/ceo/learning") {
      const body = await readJsonObject(request);
      const item = await store.createLearning(body, actor, requestId);
      return json({ mode, item }, 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/learning\/([^/]+)\/decide$/);
    if (m && ID_PART.test(m[1])) {
      const body = await readJsonObject(request);
      const item = store.decideLearning(m[1], body, actor, requestId);
      return json({ mode, item }, 200, {}, requestId);
    }

    // CEO Private Memory (strictly isolated)
    if (p === "/api/ceo/memory") {
      const body = await readJsonObject(request);
      const item = await store.createPrivateMemory(body, actor, requestId);
      return json({ mode, scope: "ceo_private", item }, 201, {}, requestId);
    }
    m = p.match(/^\/api\/ceo\/memory\/([^/]+)\/forget$/);
    if (m && ID_PART.test(m[1])) {
      const result = store.forgetPrivateMemory(m[1], actor, requestId);
      return json({ mode, ...result }, 200, {}, requestId);
    }

    return json({ error: "CEO action endpoint not found." }, 404, {}, requestId);
  } catch (error) {
    if (error instanceof CeoActionError) {
      return json({ error: error.message, code: error.code }, error.status, {}, requestId);
    }
    return json({ error: sanitizePublicError(error instanceof Error ? error.message : "Action failed.") }, 500, {}, requestId);
  }
}
