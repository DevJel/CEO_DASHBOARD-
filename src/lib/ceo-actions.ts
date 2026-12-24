const encoder = new TextEncoder();

export const CANONICAL_DEPARTMENTS = [
  "finance",
  "hr",
  "sales",
  "marketing",
  "engineering",
  "operations",
  "support",
  "analytics",
  "legal",
  "compliance"
] as const;

export type CanonicalDepartment = (typeof CANONICAL_DEPARTMENTS)[number];

export const APPROVAL_CATEGORIES = [
  "budget_spend",
  "hiring",
  "recruitment_exception",
  "operational_exception",
  "project_launch",
  "policy_change",
  "contract_commitment",
  "client_escalation",
  "system_change",
  "agent_action"
] as const;

export type ApprovalCategory = (typeof APPROVAL_CATEGORIES)[number];

export const APPROVAL_DECISIONS = [
  "approved",
  "approved_with_conditions",
  "rejected",
  "returned",
  "info_requested",
  "deferred"
] as const;

export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

export const DECISION_OUTCOMES = [
  "approved",
  "rejected",
  "deferred",
  "info_requested",
  "delegated"
] as const;

export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];

export const PRIORITIES = ["critical", "high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export type MemoryProvenance = "user_provided" | "inferred" | "reviewed";
export type RiskStatus = "open" | "escalated" | "mitigating" | "resolved";
export type DirectiveStatus = "draft" | "previewed" | "issued" | "closed";
export type ReportStatus = "pending_review" | "changes_requested" | "hold" | "approved" | "rejected";
export type LessonStatus = "proposed" | "approved" | "rejected";

export interface HistoryEntry {
  timestamp: string;
  actor: string;
  action: string;
  outcome: string;
  rationale: string;
  conditions?: string;
  contentHash: string;
  requestId: string;
}

export interface ApprovalItem {
  id: string;
  category: ApprovalCategory;
  title: string;
  requester: string;
  department: CanonicalDepartment;
  justification: string;
  impact: string;
  priority: Priority;
  status: "pending" | ApprovalDecision;
  version: number;
  contentHash: string;
  expiresAt?: string;
  conditions?: string;
  rationale?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
  updatedAt: string;
  history: HistoryEntry[];
}

export interface DecisionItem {
  id: string;
  title: string;
  context: string;
  options: string;
  recommendation: string;
  risk: Priority;
  owner: string;
  deadline?: string;
  status: "open" | DecisionOutcome;
  delegatedTo?: CanonicalDepartment;
  conditions?: string;
  rationale?: string;
  version: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
  history: HistoryEntry[];
}

export interface DirectiveItem {
  id: string;
  title: string;
  instructions: string;
  recipients: CanonicalDepartment[];
  scope: string;
  priority: Priority;
  dueDate?: string;
  deliverables: string;
  status: DirectiveStatus;
  version: number;
  contentHash: string;
  previewedHash?: string;
  previewedAt?: string;
  issuedAt?: string;
  issuedBy?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
  history: HistoryEntry[];
}

export interface ReportRecord {
  id: string;
  title: string;
  department: CanonicalDepartment;
  period: string;
  author: string;
  summary: string;
  content: string;
  version: number;
  contentHash: string;
  status: ReportStatus;
  reviews: Array<{
    reviewer_role: "general_manager" | "work_quality_checker";
    decision: "approved" | "rejected" | "changes_requested";
    reviewer: string;
    version: number;
    contentHash: string;
    note?: string;
    reviewedAt: string;
  }>;
  ceoDisposition?: "noted" | "approved_release" | "hold" | "request_revision";
  ceoNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InboxItem {
  id: string;
  subject: string;
  source: string;
  category: string;
  department: CanonicalDepartment;
  priority: Priority;
  summary: string;
  read: boolean;
  pinned: boolean;
  archived: boolean;
  ceoNote?: string;
  followUpDepartment?: CanonicalDepartment;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RiskItem {
  id: string;
  title: string;
  department: CanonicalDepartment;
  severity: Priority;
  likelihood: "high" | "medium" | "low";
  mitigation: string;
  owner: string;
  status: RiskStatus;
  resolutionNote?: string;
  version: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningItem {
  id: string;
  title: string;
  lesson: string;
  provenance: string;
  department: CanonicalDepartment;
  status: LessonStatus;
  autonomousPolicyChange: false;
  rationale?: string;
  version: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateMemoryItem {
  id: string;
  title: string;
  content: string;
  provenance: MemoryProvenance;
  scope: "ceo_private";
  version: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  seq: number;
  requestId: string;
  timestamp: string;
  actor: string;
  action: string;
  resourceType: string;
  resourceId: string;
  contentHash?: string;
  outcome: "allowed" | "blocked" | "replayed";
  reason: string;
  idempotencyKey?: string;
  prevHash: string;
  entryHash: string;
}

export interface AuditChainVerification {
  valid: boolean;
  count: number;
  headHash: string;
  anchorHash: string;
  brokenAtId?: string;
}

export class CeoActionError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = "INVALID_REQUEST") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function computeContentHash(payload: unknown): Promise<string> {
  const canonical = stableStringify(payload);
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(canonical));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return "{" + keys.map(k => JSON.stringify(k) + ":" + stableStringify(record[k])).join(",") + "}";
}

function assertBoundedString(value: unknown, label: string, maxLen: number, required = true): string {
  if (value === undefined || value === null || value === "") {
    if (required) throw new CeoActionError(`${label} is required.`);
    return "";
  }
  if (typeof value !== "string") throw new CeoActionError(`${label} must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new CeoActionError(`${label} is required.`);
  if (trimmed.length > maxLen) throw new CeoActionError(`${label} exceeds maximum length (${maxLen}).`);
  return trimmed;
}

function assertDepartment(value: unknown, label = "Department"): CanonicalDepartment {
  if (typeof value !== "string" || !(CANONICAL_DEPARTMENTS as readonly string[]).includes(value)) {
    throw new CeoActionError(`${label} must be a canonical department key.`);
  }
  return value as CanonicalDepartment;
}

function assertPriority(value: unknown): Priority {
  if (typeof value !== "string" || !(PRIORITIES as readonly string[]).includes(value)) {
    throw new CeoActionError("Priority must be critical, high, medium, or low.");
  }
  return value as Priority;
}

function assertIdempotencyKey(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(value)) {
    throw new CeoActionError("Invalid idempotency key format.");
  }
  return value;
}

function hasDualApproval(report: ReportRecord): boolean {
  const roles = new Set(
    report.reviews
      .filter(
        r =>
          r.decision === "approved" &&
          r.version === report.version &&
          r.contentHash === report.contentHash
      )
      .map(r => r.reviewer_role)
  );
  return roles.has("general_manager") && roles.has("work_quality_checker");
}

function capMap<T>(map: Map<string, T>, max = 250): void {
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (!oldest) break;
    map.delete(oldest);
  }
}

export class CeoActionStore {
  private approvals = new Map<string, ApprovalItem>();
  private decisions = new Map<string, DecisionItem>();
  private directives = new Map<string, DirectiveItem>();
  private reports = new Map<string, ReportRecord>();
  private inbox = new Map<string, InboxItem>();
  private risks = new Map<string, RiskItem>();
  private learning = new Map<string, LearningItem>();
  private memory = new Map<string, PrivateMemoryItem>();
  private audit: AuditEvent[] = [];
  private auditSeq = 0;
  private auditAnchorHash = "0".repeat(64);
  private auditHeadHash = "0".repeat(64);
  private auditChainTail: Promise<void> = Promise.resolve();
  private idempotency = new Map<string, { action: string; response: unknown }>();

  private async computeAuditDigest(ev: AuditEvent, prevHash: string): Promise<string> {
    return computeContentHash({
      id: ev.id,
      seq: ev.seq,
      requestId: ev.requestId,
      timestamp: ev.timestamp,
      actor: ev.actor,
      action: ev.action,
      resourceType: ev.resourceType,
      resourceId: ev.resourceId,
      contentHash: ev.contentHash || "",
      outcome: ev.outcome,
      reason: ev.reason,
      idempotencyKey: ev.idempotencyKey || "",
      prevHash
    });
  }

  private recordAudit(entry: Omit<AuditEvent, "id" | "seq" | "timestamp" | "prevHash" | "entryHash">): void {
    const seq = ++this.auditSeq;
    const ev: AuditEvent = {
      id: crypto.randomUUID(),
      seq,
      timestamp: new Date().toISOString(),
      prevHash: "",
      entryHash: "",
      ...entry
    };
    this.audit.unshift(ev);
    if (this.audit.length > 1000) {
      const evicted = this.audit.pop();
      if (evicted && evicted.entryHash) {
        this.auditAnchorHash = evicted.entryHash;
      }
    }
    this.auditChainTail = this.auditChainTail.then(async () => {
      const prev = this.auditHeadHash;
      const digest = await this.computeAuditDigest(ev, prev);
      ev.prevHash = prev;
      ev.entryHash = digest;
      this.auditHeadHash = digest;
    });
  }

  private checkReplay(key: string | undefined, action: string, actor: string, requestId: string, resourceType: string): unknown | null {
    if (!key) return null;
    const existing = this.idempotency.get(key);
    if (!existing) return null;
    if (existing.action !== action) {
      this.recordAudit({
        requestId,
        actor,
        action,
        resourceType,
        resourceId: key,
        outcome: "blocked",
        reason: "Idempotency key reused for a different action.",
        idempotencyKey: key
      });
      throw new CeoActionError("Idempotency key was already used for a different action.", 409, "IDEMPOTENCY_CONFLICT");
    }
    this.recordAudit({
      requestId,
      actor,
      action,
      resourceType,
      resourceId: key,
      outcome: "replayed",
      reason: "Duplicate request returned prior confirmed outcome.",
      idempotencyKey: key
    });
    return existing.response;
  }

  private storeReplay(key: string | undefined, action: string, response: unknown): void {
    if (!key) return;
    this.idempotency.set(key, { action, response });
    capMap(this.idempotency, 500);
  }

  getSummary() {
    const approvals = [...this.approvals.values()];
    const decisions = [...this.decisions.values()];
    const directives = [...this.directives.values()];
    const reports = [...this.reports.values()];
    const inbox = [...this.inbox.values()];
    const risks = [...this.risks.values()];
    const learning = [...this.learning.values()];
    return {
      counts: {
        pendingApprovals: approvals.filter(x => x.status === "pending").length,
        openDecisions: decisions.filter(x => x.status === "open").length,
        draftDirectives: directives.filter(x => x.status === "draft" || x.status === "previewed").length,
        issuedDirectives: directives.filter(x => x.status === "issued").length,
        approvedReports: reports.filter(x => x.status === "approved" && hasDualApproval(x)).length,
        pendingReports: reports.filter(x => x.status !== "approved").length,
        unreadInbox: inbox.filter(x => !x.read && !x.archived).length,
        openRisks: risks.filter(x => x.status === "open" || x.status === "escalated").length,
        proposedLessons: learning.filter(x => x.status === "proposed").length,
        auditEvents: this.audit.length
      },
      // Note: CEO private memory is intentionally excluded from general summary projections.
      approvals,
      decisions,
      directives,
      reports,
      inbox,
      risks,
      learning
    };
  }

  listApprovals() { return [...this.approvals.values()]; }
  listDecisions() { return [...this.decisions.values()]; }
  listDirectives() { return [...this.directives.values()]; }
  listReports() { return [...this.reports.values()]; }
  listInbox() { return [...this.inbox.values()]; }
  listRisks() { return [...this.risks.values()]; }
  listLearning() { return [...this.learning.values()]; }
  listPrivateMemory() { return [...this.memory.values()]; }

  listAudit(filters: { resourceType?: string; outcome?: string; search?: string } = {}) {
    const q = (filters.search || "").trim().toLowerCase();
    return this.audit.filter(ev => {
      if (filters.resourceType && ev.resourceType !== filters.resourceType) return false;
      if (filters.outcome && ev.outcome !== filters.outcome) return false;
      if (q) {
        const hay = `${ev.action} ${ev.resourceType} ${ev.resourceId} ${ev.reason} ${ev.actor} ${ev.requestId} ${ev.entryHash}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  async listAuditAsync(filters: { resourceType?: string; outcome?: string; search?: string } = {}) {
    await this.auditChainTail;
    return this.listAudit(filters);
  }

  async verifyAuditChain(): Promise<AuditChainVerification> {
    await this.auditChainTail;
    const ordered = [...this.audit].reverse();
    let expectedPrev = this.auditAnchorHash;
    for (const ev of ordered) {
      if (ev.prevHash !== expectedPrev) {
        return {
          valid: false,
          count: ordered.length,
          headHash: this.auditHeadHash,
          anchorHash: this.auditAnchorHash,
          brokenAtId: ev.id
        };
      }
      const recomputed = await this.computeAuditDigest(ev, expectedPrev);
      if (ev.entryHash !== recomputed) {
        return {
          valid: false,
          count: ordered.length,
          headHash: this.auditHeadHash,
          anchorHash: this.auditAnchorHash,
          brokenAtId: ev.id
        };
      }
      expectedPrev = ev.entryHash;
    }
    return {
      valid: true,
      count: ordered.length,
      headHash: expectedPrev,
      anchorHash: this.auditAnchorHash
    };
  }

  async createApproval(input: Record<string, unknown>, actor: string, requestId: string) {
    const idempotencyKey = assertIdempotencyKey(input.idempotencyKey);
    const replay = this.checkReplay(idempotencyKey, "approval.create", actor, requestId, "approval");
    if (replay) return { item: replay, replayed: true };

    const category = input.category;
    if (typeof category !== "string" || !(APPROVAL_CATEGORIES as readonly string[]).includes(category)) {
      throw new CeoActionError("Invalid approval category.");
    }
    const title = assertBoundedString(input.title, "Title", 160);
    const requester = assertBoundedString(input.requester, "Requester", 120);
    const department = assertDepartment(input.department);
    const justification = assertBoundedString(input.justification, "Justification", 2000);
    const impact = assertBoundedString(input.impact, "Impact / amount", 500);
    const priority = assertPriority(input.priority);
    const expiresAtRaw = assertBoundedString(input.expiresAt, "Expiry", 40, false);
    let expiresAt: string | undefined;
    if (expiresAtRaw) {
      const parsed = Date.parse(expiresAtRaw);
      if (Number.isNaN(parsed)) throw new CeoActionError("Expiry must be a valid ISO date.");
      expiresAt = new Date(parsed).toISOString();
    }
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({
      id,
      category,
      title,
      requester,
      department,
      justification,
      impact,
      priority,
      expiresAt: expiresAt || null,
      version: 1
    });
    const item: ApprovalItem = {
      id,
      category: category as ApprovalCategory,
      title,
      requester,
      department,
      justification,
      impact,
      priority,
      status: "pending",
      version: 1,
      contentHash,
      expiresAt,
      createdAt: now,
      updatedAt: now,
      history: [{ timestamp: now, actor, action: "created", outcome: "pending", rationale: "Approval request queued.", contentHash, requestId }]
    };
    this.approvals.set(id, item);
    capMap(this.approvals);
    this.recordAudit({ requestId, actor, action: "approval.create", resourceType: "approval", resourceId: id, contentHash, outcome: "allowed", reason: `Created ${category} approval request.`, idempotencyKey });
    this.storeReplay(idempotencyKey, "approval.create", item);
    return { item, replayed: false };
  }

  async decideApproval(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const idempotencyKey = assertIdempotencyKey(input.idempotencyKey);
    const replay = this.checkReplay(idempotencyKey, `approval.decide:${id}`, actor, requestId, "approval");
    if (replay) return { item: replay, replayed: true };

    const item = this.approvals.get(id);
    if (!item) throw new CeoActionError("Approval request not found.", 404, "NOT_FOUND");
    const decision = input.decision;
    if (typeof decision !== "string" || !(APPROVAL_DECISIONS as readonly string[]).includes(decision)) {
      throw new CeoActionError("Decision must be a permitted CEO approval disposition.");
    }
    const expectedHash = assertBoundedString(input.expectedHash, "Expected content hash", 64);
    if (expectedHash !== item.contentHash) {
      this.recordAudit({ requestId, actor, action: "approval.decide", resourceType: "approval", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Content hash mismatch on approval confirmation.", idempotencyKey });
      throw new CeoActionError("Artifact hash does not match the previewed version. Refresh and re-confirm.", 409, "HASH_MISMATCH");
    }
    if (input.expectedVersion !== undefined && Number(input.expectedVersion) !== item.version) {
      throw new CeoActionError("Version conflict detected. Refresh before acting.", 409, "VERSION_CONFLICT");
    }
    if (item.expiresAt && Date.parse(item.expiresAt) <= Date.now() && (decision === "approved" || decision === "approved_with_conditions")) {
      this.recordAudit({ requestId, actor, action: "approval.decide", resourceType: "approval", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Approval request expired.", idempotencyKey });
      throw new CeoActionError("This approval request has expired and cannot be approved.", 409, "EXPIRED");
    }
    const rationale = assertBoundedString(input.rationale, "Rationale", 1000, decision !== "approved");
    const conditions = assertBoundedString(input.conditions, "Conditions", 1000, decision === "approved_with_conditions");
    if (input.confirmed !== true) {
      throw new CeoActionError("Explicit CEO confirmation is required.");
    }
    const now = new Date().toISOString();
    item.status = decision as ApprovalDecision;
    item.conditions = conditions || undefined;
    item.rationale = rationale || undefined;
    item.decidedBy = actor;
    item.decidedAt = now;
    item.version += 1;
    item.updatedAt = now;
    item.history.push({ timestamp: now, actor, action: "ceo_decision", outcome: decision, rationale: rationale || "Confirmed by CEO.", conditions: conditions || undefined, contentHash: item.contentHash, requestId });
    this.recordAudit({ requestId, actor, action: "approval.decide", resourceType: "approval", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: `CEO disposition: ${decision}.`, idempotencyKey });
    this.storeReplay(idempotencyKey, `approval.decide:${id}`, item);
    return { item, replayed: false };
  }

  async createDecision(input: Record<string, unknown>, actor: string, requestId: string) {
    const idempotencyKey = assertIdempotencyKey(input.idempotencyKey);
    const replay = this.checkReplay(idempotencyKey, "decision.create", actor, requestId, "decision");
    if (replay) return { item: replay, replayed: true };

    const title = assertBoundedString(input.title, "Title", 160);
    const context = assertBoundedString(input.context, "Context", 2500);
    const options = assertBoundedString(input.options, "Options", 1500, false);
    const recommendation = assertBoundedString(input.recommendation, "Recommendation", 1000, false);
    const risk = assertPriority(input.risk);
    const owner = assertBoundedString(input.owner, "Owner", 120);
    const deadline = assertBoundedString(input.deadline, "Deadline", 40, false);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({ id, title, context, options, recommendation, risk, owner, deadline, version: 1 });
    const item: DecisionItem = {
      id,
      title,
      context,
      options,
      recommendation,
      risk,
      owner,
      deadline: deadline || undefined,
      status: "open",
      version: 1,
      contentHash,
      createdAt: now,
      updatedAt: now,
      history: [{ timestamp: now, actor, action: "created", outcome: "open", rationale: "Added to CEO decision register.", contentHash, requestId }]
    };
    this.decisions.set(id, item);
    capMap(this.decisions);
    this.recordAudit({ requestId, actor, action: "decision.create", resourceType: "decision", resourceId: id, contentHash, outcome: "allowed", reason: "Decision draft created.", idempotencyKey });
    this.storeReplay(idempotencyKey, "decision.create", item);
    return { item, replayed: false };
  }

  async decideDecision(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const idempotencyKey = assertIdempotencyKey(input.idempotencyKey);
    const replay = this.checkReplay(idempotencyKey, `decision.decide:${id}`, actor, requestId, "decision");
    if (replay) return { item: replay, replayed: true };

    const item = this.decisions.get(id);
    if (!item) throw new CeoActionError("Decision not found.", 404, "NOT_FOUND");
    const outcome = input.outcome;
    if (typeof outcome !== "string" || !(DECISION_OUTCOMES as readonly string[]).includes(outcome)) {
      throw new CeoActionError("Invalid decision outcome.");
    }
    const expectedHash = assertBoundedString(input.expectedHash, "Expected content hash", 64);
    if (expectedHash !== item.contentHash) {
      this.recordAudit({ requestId, actor, action: "decision.decide", resourceType: "decision", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Decision hash mismatch.", idempotencyKey });
      throw new CeoActionError("Decision content hash mismatch. Refresh and confirm again.", 409, "HASH_MISMATCH");
    }
    if (input.confirmed !== true) throw new CeoActionError("Explicit CEO confirmation is required.");
    const delegatedTo = outcome === "delegated" ? assertDepartment(input.delegatedTo, "Delegated department") : undefined;
    const rationale = assertBoundedString(input.rationale, "Rationale", 1000, outcome !== "approved");
    const conditions = assertBoundedString(input.conditions, "Conditions", 1000, false);
    const now = new Date().toISOString();
    item.status = outcome as DecisionOutcome;
    item.delegatedTo = delegatedTo;
    item.rationale = rationale || undefined;
    item.conditions = conditions || undefined;
    item.version += 1;
    item.updatedAt = now;
    item.history.push({ timestamp: now, actor, action: "ceo_decision", outcome, rationale: rationale || "Recorded by CEO.", conditions: conditions || undefined, contentHash: item.contentHash, requestId });
    this.recordAudit({ requestId, actor, action: "decision.decide", resourceType: "decision", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: `Decision recorded: ${outcome}.`, idempotencyKey });
    this.storeReplay(idempotencyKey, `decision.decide:${id}`, item);
    return { item, replayed: false };
  }

  async createDirective(input: Record<string, unknown>, actor: string, requestId: string) {
    const idempotencyKey = assertIdempotencyKey(input.idempotencyKey);
    const replay = this.checkReplay(idempotencyKey, "directive.create", actor, requestId, "directive");
    if (replay) return { item: replay, replayed: true };

    const title = assertBoundedString(input.title, "Title", 160);
    const instructions = assertBoundedString(input.instructions, "Instructions", 3000);
    if (!Array.isArray(input.recipients) || input.recipients.length === 0 || input.recipients.length > 10) {
      throw new CeoActionError("Select at least one canonical recipient department.");
    }
    const recipients = [...new Set(input.recipients.map(r => assertDepartment(r, "Recipient department")))];
    const scope = assertBoundedString(input.scope, "Scope", 300);
    const priority = assertPriority(input.priority);
    const dueDate = assertBoundedString(input.dueDate, "Due date", 40, false);
    const deliverables = assertBoundedString(input.deliverables, "Deliverables", 1000, false);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({ id, title, instructions, recipients, scope, priority, dueDate, deliverables, version: 1 });
    const item: DirectiveItem = {
      id,
      title,
      instructions,
      recipients,
      scope,
      priority,
      dueDate: dueDate || undefined,
      deliverables,
      status: "draft",
      version: 1,
      contentHash,
      createdAt: now,
      updatedAt: now,
      history: [{ timestamp: now, actor, action: "drafted", outcome: "draft", rationale: "Directive drafted (not issued).", contentHash, requestId }]
    };
    this.directives.set(id, item);
    capMap(this.directives);
    this.recordAudit({ requestId, actor, action: "directive.create", resourceType: "directive", resourceId: id, contentHash, outcome: "allowed", reason: `Drafted directive for ${recipients.join(", ")}.`, idempotencyKey });
    this.storeReplay(idempotencyKey, "directive.create", item);
    return { item, replayed: false };
  }

  previewDirective(id: string, actor: string, requestId: string) {
    const item = this.directives.get(id);
    if (!item) throw new CeoActionError("Directive not found.", 404, "NOT_FOUND");
    if (item.status === "issued" || item.status === "closed") {
      throw new CeoActionError("Directive has already been issued.", 409, "INVALID_STATE");
    }
    const now = new Date().toISOString();
    item.status = "previewed";
    item.previewedHash = item.contentHash;
    item.previewedAt = now;
    item.updatedAt = now;
    item.history.push({ timestamp: now, actor, action: "previewed", outcome: "previewed", rationale: "Preview generated and hash bound for confirmation.", contentHash: item.contentHash, requestId });
    this.recordAudit({ requestId, actor, action: "directive.preview", resourceType: "directive", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: "Directive previewed prior to issuance." });
    return item;
  }

  issueDirective(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const idempotencyKey = assertIdempotencyKey(input.idempotencyKey);
    const replay = this.checkReplay(idempotencyKey, `directive.issue:${id}`, actor, requestId, "directive");
    if (replay) return { item: replay, replayed: true };

    const item = this.directives.get(id);
    if (!item) throw new CeoActionError("Directive not found.", 404, "NOT_FOUND");
    if (item.status !== "previewed" || item.previewedHash !== item.contentHash) {
      this.recordAudit({ requestId, actor, action: "directive.issue", resourceType: "directive", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Directive must be previewed with matching hash before issuance.", idempotencyKey });
      throw new CeoActionError("Directive must be previewed before confirmation and issuance.", 409, "PREVIEW_REQUIRED");
    }
    const expectedHash = assertBoundedString(input.expectedHash, "Expected content hash", 64);
    if (expectedHash !== item.contentHash) {
      this.recordAudit({ requestId, actor, action: "directive.issue", resourceType: "directive", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Directive hash mismatch.", idempotencyKey });
      throw new CeoActionError("Directive content hash mismatch.", 409, "HASH_MISMATCH");
    }
    if (input.confirmed !== true) throw new CeoActionError("Explicit confirmation is required to issue a directive.");
    const now = new Date().toISOString();
    item.status = "issued";
    item.issuedAt = now;
    item.issuedBy = actor;
    item.version += 1;
    item.updatedAt = now;
    item.history.push({ timestamp: now, actor, action: "issued", outcome: "issued", rationale: "Confirmed and issued to recipients.", contentHash: item.contentHash, requestId });
    this.recordAudit({ requestId, actor, action: "directive.issue", resourceType: "directive", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: `Issued directive to ${item.recipients.join(", ")}.`, idempotencyKey });
    this.storeReplay(idempotencyKey, `directive.issue:${id}`, item);
    return { item, replayed: false };
  }

  closeDirective(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const item = this.directives.get(id);
    if (!item) throw new CeoActionError("Directive not found.", 404, "NOT_FOUND");
    if (item.status !== "issued") throw new CeoActionError("Only issued directives can be closed.", 409, "INVALID_STATE");
    const rationale = assertBoundedString(input.rationale, "Closure note", 1000);
    const now = new Date().toISOString();
    item.status = "closed";
    item.closedAt = now;
    item.version += 1;
    item.updatedAt = now;
    item.history.push({ timestamp: now, actor, action: "closed", outcome: "closed", rationale, contentHash: item.contentHash, requestId });
    this.recordAudit({ requestId, actor, action: "directive.close", resourceType: "directive", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: "Directive closed." });
    return item;
  }

  async createReport(input: Record<string, unknown>, actor: string, requestId: string) {
    const title = assertBoundedString(input.title, "Title", 160);
    const department = assertDepartment(input.department);
    const period = assertBoundedString(input.period, "Period", 60);
    const author = assertBoundedString(input.author, "Author", 120);
    const summary = assertBoundedString(input.summary, "Summary", 1000);
    const content = assertBoundedString(input.content, "Content", 10000);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({ id, title, department, period, author, summary, content, version: 1 });
    const item: ReportRecord = {
      id,
      title,
      department,
      period,
      author,
      summary,
      content,
      version: 1,
      contentHash,
      status: "pending_review",
      reviews: [],
      createdAt: now,
      updatedAt: now
    };
    this.reports.set(id, item);
    capMap(this.reports);
    this.recordAudit({ requestId, actor, action: "report.submit", resourceType: "report", resourceId: id, contentHash, outcome: "allowed", reason: "Report submitted awaiting independent GM + WQC review." });
    return item;
  }

  ceoReportDisposition(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const item = this.reports.get(id);
    if (!item) throw new CeoActionError("Report not found.", 404, "NOT_FOUND");
    const disposition = input.disposition;
    if (typeof disposition !== "string" || !["noted", "approved_release", "hold", "request_revision"].includes(disposition)) {
      throw new CeoActionError("Invalid CEO report disposition.");
    }
    const expectedHash = assertBoundedString(input.expectedHash, "Expected content hash", 64);
    if (expectedHash !== item.contentHash) {
      this.recordAudit({ requestId, actor, action: "report.disposition", resourceType: "report", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Report hash mismatch." });
      throw new CeoActionError("Report hash mismatch.", 409, "HASH_MISMATCH");
    }
    if (disposition === "approved_release" && !hasDualApproval(item)) {
      this.recordAudit({ requestId, actor, action: "report.disposition", resourceType: "report", resourceId: id, contentHash: item.contentHash, outcome: "blocked", reason: "Attempted release without version-bound GM and WQC dual approval." });
      throw new CeoActionError("Release blocked: independent GM and WQC approvals matching this exact version and SHA-256 hash are required.", 409, "DUAL_REVIEW_REQUIRED");
    }
    const note = assertBoundedString(input.note, "Note", 1000, disposition === "request_revision" || disposition === "hold");
    const now = new Date().toISOString();
    item.ceoDisposition = disposition as ReportRecord["ceoDisposition"];
    item.ceoNote = note || undefined;
    if (disposition === "approved_release") item.status = "approved";
    if (disposition === "hold") item.status = "hold";
    if (disposition === "request_revision") item.status = "changes_requested";
    item.updatedAt = now;
    this.recordAudit({ requestId, actor, action: "report.disposition", resourceType: "report", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: `CEO disposition: ${disposition}.` });
    return item;
  }

  createInboxItem(input: Record<string, unknown>, actor: string, requestId: string) {
    const subject = assertBoundedString(input.subject, "Subject", 180);
    const source = assertBoundedString(input.source, "Source", 120);
    const category = assertBoundedString(input.category, "Category", 60);
    const department = assertDepartment(input.department);
    const priority = assertPriority(input.priority);
    const summary = assertBoundedString(input.summary, "Summary", 2000);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const item: InboxItem = {
      id,
      subject,
      source,
      category,
      department,
      priority,
      summary,
      read: false,
      pinned: false,
      archived: false,
      createdAt: now,
      updatedAt: now
    };
    this.inbox.set(id, item);
    capMap(this.inbox);
    this.recordAudit({ requestId, actor, action: "inbox.create", resourceType: "inbox", resourceId: id, outcome: "allowed", reason: "Executive inbox item recorded." });
    return item;
  }

  triageInboxItem(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const item = this.inbox.get(id);
    if (!item) throw new CeoActionError("Inbox item not found.", 404, "NOT_FOUND");
    if (typeof input.read === "boolean") item.read = input.read;
    if (typeof input.pinned === "boolean") item.pinned = input.pinned;
    if (typeof input.archived === "boolean") item.archived = input.archived;
    if (input.ceoNote !== undefined) item.ceoNote = assertBoundedString(input.ceoNote, "CEO note", 1000, false) || undefined;
    if (input.followUpDepartment !== undefined && input.followUpDepartment !== "") {
      item.followUpDepartment = assertDepartment(input.followUpDepartment, "Follow-up department");
    }
    if (input.dueDate !== undefined) item.dueDate = assertBoundedString(input.dueDate, "Due date", 40, false) || undefined;
    item.updatedAt = new Date().toISOString();
    this.recordAudit({ requestId, actor, action: "inbox.triage", resourceType: "inbox", resourceId: id, outcome: "allowed", reason: "Executive inbox item updated." });
    return item;
  }

  async createRisk(input: Record<string, unknown>, actor: string, requestId: string) {
    const title = assertBoundedString(input.title, "Title", 160);
    const department = assertDepartment(input.department);
    const severity = assertPriority(input.severity);
    const likelihood = input.likelihood;
    if (typeof likelihood !== "string" || !["high", "medium", "low"].includes(likelihood)) {
      throw new CeoActionError("Likelihood must be high, medium, or low.");
    }
    const mitigation = assertBoundedString(input.mitigation, "Mitigation", 1500);
    const owner = assertBoundedString(input.owner, "Owner", 120);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({ id, title, department, severity, likelihood, mitigation, owner, version: 1 });
    const item: RiskItem = {
      id,
      title,
      department,
      severity,
      likelihood: likelihood as RiskItem["likelihood"],
      mitigation,
      owner,
      status: "open",
      version: 1,
      contentHash,
      createdAt: now,
      updatedAt: now
    };
    this.risks.set(id, item);
    capMap(this.risks);
    this.recordAudit({ requestId, actor, action: "risk.create", resourceType: "risk", resourceId: id, contentHash, outcome: "allowed", reason: "Risk registered." });
    return item;
  }

  transitionRisk(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const item = this.risks.get(id);
    if (!item) throw new CeoActionError("Risk not found.", 404, "NOT_FOUND");
    const status = input.status;
    if (typeof status !== "string" || !["open", "escalated", "mitigating", "resolved"].includes(status)) {
      throw new CeoActionError("Invalid risk status.");
    }
    const note = assertBoundedString(input.note, "Note", 1000, status === "escalated" || status === "resolved");
    item.status = status as RiskStatus;
    item.resolutionNote = note || undefined;
    item.version += 1;
    item.updatedAt = new Date().toISOString();
    this.recordAudit({ requestId, actor, action: "risk.transition", resourceType: "risk", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: `Risk status changed to ${status}.` });
    return item;
  }

  async createLearning(input: Record<string, unknown>, actor: string, requestId: string) {
    const title = assertBoundedString(input.title, "Title", 160);
    const lesson = assertBoundedString(input.lesson, "Lesson", 2000);
    const provenance = assertBoundedString(input.provenance, "Provenance", 300);
    const department = assertDepartment(input.department);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({ id, title, lesson, provenance, department, version: 1 });
    const item: LearningItem = {
      id,
      title,
      lesson,
      provenance,
      department,
      status: "proposed",
      autonomousPolicyChange: false,
      version: 1,
      contentHash,
      createdAt: now,
      updatedAt: now
    };
    this.learning.set(id, item);
    capMap(this.learning);
    this.recordAudit({ requestId, actor, action: "learning.propose", resourceType: "learning", resourceId: id, contentHash, outcome: "allowed", reason: "Lesson proposed for CEO approval." });
    return item;
  }

  decideLearning(id: string, input: Record<string, unknown>, actor: string, requestId: string) {
    const item = this.learning.get(id);
    if (!item) throw new CeoActionError("Learning item not found.", 404, "NOT_FOUND");
    const status = input.status;
    if (status !== "approved" && status !== "rejected") {
      throw new CeoActionError("Status must be approved or rejected.");
    }
    const rationale = assertBoundedString(input.rationale, "Rationale", 1000);
    item.status = status;
    item.rationale = rationale;
    item.version += 1;
    item.updatedAt = new Date().toISOString();
    this.recordAudit({ requestId, actor, action: "learning.decide", resourceType: "learning", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: `DIOLE lesson ${status}.` });
    return item;
  }

  async createPrivateMemory(input: Record<string, unknown>, actor: string, requestId: string) {
    const title = assertBoundedString(input.title, "Title", 160);
    const content = assertBoundedString(input.content, "Content", 4000);
    const provenance = input.provenance;
    if (typeof provenance !== "string" || !["user_provided", "inferred", "reviewed"].includes(provenance)) {
      throw new CeoActionError("Invalid memory provenance.");
    }
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const contentHash = await computeContentHash({ id, title, content, provenance, scope: "ceo_private", version: 1 });
    const item: PrivateMemoryItem = {
      id,
      title,
      content,
      provenance: provenance as MemoryProvenance,
      scope: "ceo_private",
      version: 1,
      contentHash,
      createdAt: now,
      updatedAt: now
    };
    this.memory.set(id, item);
    capMap(this.memory);
    // Do not copy private memory content into audit logs.
    this.recordAudit({ requestId, actor, action: "memory.create", resourceType: "private_memory", resourceId: id, contentHash, outcome: "allowed", reason: "CEO-private memory record added (content redacted from audit)." });
    return item;
  }

  forgetPrivateMemory(id: string, actor: string, requestId: string) {
    const item = this.memory.get(id);
    if (!item) throw new CeoActionError("Private memory record not found.", 404, "NOT_FOUND");
    this.memory.delete(id);
    this.recordAudit({ requestId, actor, action: "memory.forget", resourceType: "private_memory", resourceId: id, contentHash: item.contentHash, outcome: "allowed", reason: "CEO-private memory record removed." });
    return { deleted: true, id };
  }
}

export const defaultCeoActionStore = new CeoActionStore();
