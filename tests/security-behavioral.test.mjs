import test from "node:test";
import assert from "node:assert/strict";
import {
  isAllowedEmailReviewPath,
  isValidReportId,
  sanitizePublicError,
  timingSafeStringEqual,
  validateMcpEndpoint,
  verifyDualReviewIntegrity
} from "../src/lib/security-validators.ts";
import { handleEmailPolicyRoute } from "../src/lib/email-policy-routes.ts";
import { html } from "../src/ui/dashboard.ts";

test("email review proxy path allowlist blocks traversal, encoding, and unknown paths", () => {
  assert.equal(isAllowedEmailReviewPath("/api/email-review/review-queue"), true);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/ai-playground"), true);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/case_123-abc"), true);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/case_123/attachments/0"), true);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/case_123/response-draft"), true);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/case_123/pdf-draft"), true);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/case_123/response-pdf"), true);

  assert.equal(isAllowedEmailReviewPath("/api/email-review/../admin"), false);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/%2e%2e/secret"), false);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/a\\b"), false);
  assert.equal(isAllowedEmailReviewPath("/api/email-review//review-queue"), false);
  assert.equal(isAllowedEmailReviewPath("/api/email-review/cases/case_1/delete"), false);
  assert.equal(isAllowedEmailReviewPath("/api/other/review-queue"), false);
});

test("MCP endpoint validation enforces pinned HTTPS origin and clean path", () => {
  const valid = validateMcpEndpoint("https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp");
  assert.equal(valid.pathname, "/mcp");

  assert.throws(() => validateMcpEndpoint("http://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp"));
  assert.throws(() => validateMcpEndpoint("https://evil.example.com/mcp"));
  assert.throws(() => validateMcpEndpoint("https://im-the-ceo-mcp.imtheceomcp.workers.dev/other"));
  assert.throws(() => validateMcpEndpoint("https://user:pass@im-the-ceo-mcp.imtheceomcp.workers.dev/mcp"));
  assert.throws(() => validateMcpEndpoint("https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp?x=1"));
  assert.throws(() => validateMcpEndpoint("https://im-the-ceo-mcp.imtheceomcp.workers.dev/mcp#frag"));
});

test("report integrity check requires both GM and WQC approvals on approved reports", () => {
  assert.doesNotThrow(() => verifyDualReviewIntegrity({ status: "pending", reviews: [] }));
  assert.doesNotThrow(() =>
    verifyDualReviewIntegrity({
      status: "approved",
      reviews: [
        { reviewer_role: "general_manager", decision: "approved" },
        { reviewer_role: "work_quality_checker", decision: "approved" }
      ]
    })
  );
  assert.throws(() =>
    verifyDualReviewIntegrity({
      status: "approved",
      reviews: [{ reviewer_role: "general_manager", decision: "approved" }]
    })
  );
  assert.throws(() =>
    verifyDualReviewIntegrity({
      status: "approved",
      reviews: [
        { reviewer_role: "general_manager", decision: "approved" },
        { reviewer_role: "work_quality_checker", decision: "rejected" }
      ]
    })
  );
});

test("timing-safe equality and UUID report ID validation", async () => {
  assert.equal(await timingSafeStringEqual("ceo@example.com", "ceo@example.com"), true);
  assert.equal(await timingSafeStringEqual("ceo@example.com", "other@example.com"), false);
  assert.equal(await timingSafeStringEqual("short", "much-longer-string"), false);

  assert.equal(isValidReportId("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isValidReportId("../secret"), false);
  assert.equal(isValidReportId("not-a-uuid"), false);
});

test("error sanitization hides sensitive internals", () => {
  assert.equal(sanitizePublicError("Access token mismatch"), "The service encountered a configuration error.");
  assert.equal(sanitizePublicError("Invalid SQL syntax"), "The service encountered a configuration error.");
  assert.equal(sanitizePublicError("A valid report ID is required."), "A valid report ID is required.");
});

test("employment verification route ignores caller-supplied approval flags", async () => {
  const url = new URL("http://127.0.0.1:3000/api/email-policy/evaluate");
  const req = new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requesterIdentityVerified: true,
      purposeVerified: true,
      employeeConsentValid: true,
      legallyRequired: false,
      authenticity: "verified",
      integrity: "clear",
      requestedFields: ["employee_name"],
      hrApproval: true,
      complianceApproval: true
    })
  });
  const res = await handleEmailPolicyRoute(req, url, "test-req-1");
  assert.ok(res);
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.decision.status, "MANUAL_REVIEW");
  assert.equal(payload.releasePermitted, false);
  assert.equal(res.headers.get("x-request-id"), "test-req-1");
});

test("email policy routes reject malformed JSON and non-object bodies cleanly", async () => {
  const url = new URL("http://127.0.0.1:3000/api/email-policy/assess-inbound");
  const req = new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "[]"
  });
  const res = await handleEmailPolicyRoute(req, url);
  assert.ok(res);
  assert.equal(res.status, 400);
});

test("embedded dashboard HTML has valid JS, no unsafe sinks, no inline styles, uniform SVGs, no nav numbers, and light theme", () => {
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, "dashboard script tag missing");
  assert.doesNotThrow(() => new Function(scriptMatch[1]));
  assert.equal(html.includes('onclick="'), false);
  assert.equal(html.includes('style="'), false);
  assert.equal(html.includes("document.write"), false);
  assert.equal(html.includes("alert("), false);
  assert.equal(html.includes('class="num"'), false);
  assert.equal(html.includes("color-scheme:light"), true);
  assert.equal(html.includes("--bg:#ffffff"), true);
  assert.equal(html.includes("viewport-fit=cover"), true);
  assert.equal(html.includes("@media(max-width:1024px)"), true);
  assert.equal(html.includes("@media(max-width:640px)"), true);
  assert.equal(html.includes("const ICONS = {"), true);
  assert.equal(html.includes("function btnHtml("), true);
});

test("prototype-pollution guard, content-type check, and sliding-window rate limiter work", async () => {
  const { hasUnsafeObjectKeys, isJsonContentType } = await import("../src/lib/security-validators.ts");
  const { checkRateLimit, resetRateLimitsForTest } = await import("../src/lib/rate-limit.ts");

  assert.equal(hasUnsafeObjectKeys(JSON.parse('{"ok":true,"nested":{"a":1}}')), false);
  assert.equal(hasUnsafeObjectKeys(JSON.parse('{"__proto__":{"polluted":true}}')), true);
  assert.equal(hasUnsafeObjectKeys(JSON.parse('{"nested":{"constructor":{"prototype":{}}}}')), true);

  const jsonReq = new Request("http://127.0.0.1:3000/test", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" }
  });
  const textReq = new Request("http://127.0.0.1:3000/test", {
    method: "POST",
    headers: { "content-type": "text/plain" }
  });
  assert.equal(isJsonContentType(jsonReq), true);
  assert.equal(isJsonContentType(textReq), false);

  resetRateLimitsForTest();
  assert.equal(checkRateLimit("client-1", 2, 1000, 100).allowed, true);
  assert.equal(checkRateLimit("client-1", 2, 1000, 200).allowed, true);
  const blocked = checkRateLimit("client-1", 2, 1000, 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  assert.equal(checkRateLimit("client-1", 2, 1000, 1200).allowed, true);
});
