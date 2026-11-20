import test from "node:test";
import assert from "node:assert/strict";
import { evaluateEmail, sha256Hex } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/ai-review.js";

test("AI evaluation fails closed when Workers AI is not bound", async () => {
  const result = await evaluateEmail({}, { category:"general", priority:"low", subject:"Hello", bodyText:"Can we talk?", departments:["support"], fallbackDraft:"Acknowledgement", forceHumanReview:true });
  assert.equal(result.status, "unavailable");
  assert.equal(result.evaluation.requires_human_review, true);
  assert.equal(result.evaluation.draft_reply, "Acknowledgement");
});

test("AI playground redacts identifiers and cannot waive human review", async () => {
  let captured;
  const env = { AI: { run: async (_model, input) => {
    captured = input;
    return { response: JSON.stringify({
      summary:"Routine request", intent:"general", risk:"low", risk_flags:[],
      missing_verifications:[], suggested_departments:["support"], recommended_next_step:"GM review",
      draft_reply:"Thank you for contacting Operava Global.", requires_human_review:false, confidence:0.9
    }) };
  } } };
  const result = await evaluateEmail(env, {
    category:"general", priority:"low", subject:"Contact alice@example.com",
    bodyText:"My phone is +60123456789 and OTP 123456", departments:["support"],
    fallbackDraft:"Draft", forceHumanReview:false
  });
  const serialized = JSON.stringify(captured);
  assert.equal(result.status, "completed");
  assert.equal(result.evaluation.requires_human_review, true);
  assert.equal(serialized.includes("alice@example.com"), false);
  assert.equal(serialized.includes("+60123456789"), false);
  assert.equal(serialized.includes("123456"), false);
});

test("draft hash is deterministic", async () => {
  const first = await sha256Hex("approved draft");
  const second = await sha256Hex("approved draft");
  assert.equal(first, second);
  assert.equal(first.length, 64);
});
