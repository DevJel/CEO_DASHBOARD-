import test from "node:test";
import assert from "node:assert/strict";
import { ticketNumber, minimumReplyDueAt, replyDueAt } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/workflow-policy.js";

const received = "2026-11-21T01:00:00.000Z";

test("ticket number is stable, date-scoped and readable", () => {
  assert.equal(ticketNumber("4c4ffb06-e092-419c-a276-4fd192063b7b",received),"OPV-261121-4C4FFB06E092");
});

test("minimum reply time is never earlier than five minutes after intake", () => {
  assert.equal(minimumReplyDueAt(received),"2026-11-21T01:05:00.000Z");
});

test("approval at two minutes schedules the substantive reply four minutes after approval", () => {
  assert.equal(replyDueAt(received,"2026-11-21T01:02:00.000Z"),"2026-11-21T01:06:00.000Z");
});

test("approval before one minute still respects five minutes from intake", () => {
  assert.equal(replyDueAt(received,"2026-11-21T01:00:30.000Z"),"2026-11-21T01:05:00.000Z");
});

test("approval after five minutes schedules four minutes after approval", () => {
  assert.equal(replyDueAt(received,"2026-11-21T01:10:00.000Z"),"2026-11-21T01:14:00.000Z");
});
