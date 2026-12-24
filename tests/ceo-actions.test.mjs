import test from "node:test";
import assert from "node:assert/strict";
import { CeoActionStore } from "../src/lib/ceo-actions.ts";
import { handleCeoActionRoute } from "../src/lib/ceo-action-routes.ts";

test("approval lifecycle enforces idempotency replay, hash binding, expiry, and explicit confirmation", async () => {
  const store = new CeoActionStore();
  const created = await store.createApproval(
    {
      category: "budget_spend",
      title: "Cloud Infrastructure Upgrade",
      requester: "Finance",
      department: "finance",
      justification: "Required capacity",
      impact: "$5,000",
      priority: "high",
      idempotencyKey: "appr-create-0001"
    },
    "ceo@example.com",
    "req-1"
  );
  assert.equal(created.replayed, false);

  const replayed = await store.createApproval(
    {
      category: "budget_spend",
      title: "Cloud Infrastructure Upgrade",
      requester: "Finance",
      department: "finance",
      justification: "Required capacity",
      impact: "$5,000",
      priority: "high",
      idempotencyKey: "appr-create-0001"
    },
    "ceo@example.com",
    "req-2"
  );
  assert.equal(replayed.replayed, true);
  assert.equal(replayed.item.id, created.item.id);

  // Wrong hash rejected
  await assert.rejects(
    () =>
      store.decideApproval(
        created.item.id,
        { decision: "approved", expectedHash: "deadbeef".repeat(8), confirmed: true },
        "ceo@example.com",
        "req-3"
      ),
    /hash does not match/
  );

  // Conditional approval requires conditions + explicit confirm
  const approved = await store.decideApproval(
    created.item.id,
    {
      decision: "approved_with_conditions",
      expectedHash: created.item.contentHash,
      expectedVersion: 1,
      conditions: "Cap at $4,500",
      rationale: "Approved within revised budget",
      confirmed: true,
      idempotencyKey: "appr-decide-0001"
    },
    "ceo@example.com",
    "req-4"
  );
  assert.equal(approved.item.status, "approved_with_conditions");
  assert.equal(approved.item.version, 2);

  // Expired approval cannot be approved
  const expired = await store.createApproval(
    {
      category: "hiring",
      title: "Expired Hiring Exception",
      requester: "HR",
      department: "hr",
      justification: "Backfill",
      impact: "1 headcount",
      priority: "medium",
      expiresAt: "2020-01-01T00:00:00.000Z"
    },
    "ceo@example.com",
    "req-5"
  );
  await assert.rejects(
    () =>
      store.decideApproval(
        expired.item.id,
        { decision: "approved", expectedHash: expired.item.contentHash, confirmed: true },
        "ceo@example.com",
        "req-6"
      ),
    /expired/
  );
});

test("directives enforce draft -> preview -> confirm & issue -> close sequence", async () => {
  const store = new CeoActionStore();
  const { item: draft } = await store.createDirective(
    {
      title: "Q1 Security Review",
      instructions: "Complete access audit across all departments.",
      recipients: ["compliance", "engineering"],
      scope: "Q1 audit",
      priority: "high",
      deliverables: "Signed audit checklist"
    },
    "ceo@example.com",
    "req-10"
  );

  // Issuing before preview is blocked
  assert.throws(
    () =>
      store.issueDirective(
        draft.id,
        { expectedHash: draft.contentHash, confirmed: true },
        "ceo@example.com",
        "req-11"
      ),
    /previewed/
  );

  const previewed = store.previewDirective(draft.id, "ceo@example.com", "req-12");
  assert.equal(previewed.status, "previewed");

  const { item: issued } = store.issueDirective(
    draft.id,
    { expectedHash: previewed.contentHash, confirmed: true, idempotencyKey: "dir-issue-0001" },
    "ceo@example.com",
    "req-13"
  );
  assert.equal(issued.status, "issued");

  const closed = store.closeDirective(draft.id, { rationale: "Checklist verified." }, "ceo@example.com", "req-14");
  assert.equal(closed.status, "closed");
});

test("report disposition blocks release without GM + WQC dual review", async () => {
  const store = new CeoActionStore();
  const report = await store.createReport(
    {
      title: "Monthly Operations Report",
      department: "operations",
      period: "2026-12",
      author: "Ops Lead",
      summary: "SLA metrics",
      content: "Full operational report body."
    },
    "ops@example.com",
    "req-20"
  );

  assert.throws(
    () =>
      store.ceoReportDisposition(
        report.id,
        { disposition: "approved_release", expectedHash: report.contentHash },
        "ceo@example.com",
        "req-21"
      ),
    /GM and WQC approvals/
  );

  const held = store.ceoReportDisposition(
    report.id,
    { disposition: "hold", expectedHash: report.contentHash, note: "Awaiting reviewer evidence" },
    "ceo@example.com",
    "req-22"
  );
  assert.equal(held.status, "hold");
});

test("CEO private memory is excluded from summary and redacted from audit logs", async () => {
  const store = new CeoActionStore();
  const secretPhrase = "HIGHLY_CONFIDENTIAL_BOARD_NOTE_9821";
  await store.createPrivateMemory(
    { title: "Board Prep", content: secretPhrase, provenance: "user_provided" },
    "ceo@example.com",
    "req-30"
  );

  const summaryJson = JSON.stringify(store.getSummary());
  assert.equal(summaryJson.includes(secretPhrase), false);

  const auditJson = JSON.stringify(store.listAudit());
  assert.equal(auditJson.includes(secretPhrase), false);

  const privateItems = store.listPrivateMemory();
  assert.equal(privateItems.length, 1);
  assert.equal(privateItems[0].scope, "ceo_private");
});

test("CEO action HTTP route enforces strict JSON objects and returns correlation IDs", async () => {
  const store = new CeoActionStore();
  const url = new URL("http://127.0.0.1:3000/api/ceo/approvals");
  const badReq = new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: "[]" });
  const badRes = await handleCeoActionRoute(badReq, url, "ceo-local-workspace", "corr-1", "local_governed_workspace", store);
  assert.equal(badRes?.status, 400);
  assert.equal(badRes?.headers.get("x-request-id"), "corr-1");

  const wrongType = new Request(url, { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" });
  const wrongRes = await handleCeoActionRoute(wrongType, url, "ceo-local-workspace", "corr-2", "local_governed_workspace", store);
  assert.equal(wrongRes?.status, 415);

  const protoReq = new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: '{"__proto__":{"admin":true}}'
  });
  const protoRes = await handleCeoActionRoute(protoReq, url, "ceo-local-workspace", "corr-3", "local_governed_workspace", store);
  assert.equal(protoRes?.status, 400);
});

test("audit log hash chain detects tampering and passes verification when intact", async () => {
  const store = new CeoActionStore();
  await store.createRisk(
    {
      title: "Vendor SLA Drift",
      department: "operations",
      owner: "Ops",
      severity: "high",
      likelihood: "medium",
      mitigation: "Escalation review"
    },
    "ceo@example.com",
    "req-a1"
  );
  await store.createPrivateMemory(
    { title: "Note", content: "PRIVATE_TOKEN_XYZ", provenance: "user_provided" },
    "ceo@example.com",
    "req-a2"
  );

  const ok = await store.verifyAuditChain();
  assert.equal(ok.valid, true);
  assert.equal(ok.count, 2);
  assert.match(ok.headHash, /^[a-f0-9]{64}$/);

  const verifyRes = await handleCeoActionRoute(
    new Request("http://127.0.0.1:3000/api/ceo/audit/verify"),
    new URL("http://127.0.0.1:3000/api/ceo/audit/verify"),
    "ceo@example.com",
    "req-v1",
    "local_governed_workspace",
    store
  );
  assert.equal(verifyRes?.status, 200);
  const verifyData = await verifyRes.json();
  assert.equal(verifyData.valid, true);

  // Simulate post-write tampering in memory
  const events = await store.listAuditAsync();
  events[0].reason = "TAMPERED_REASON";
  const tampered = await store.verifyAuditChain();
  assert.equal(tampered.valid, false);
  assert.equal(tampered.brokenAtId, events[0].id);
});
