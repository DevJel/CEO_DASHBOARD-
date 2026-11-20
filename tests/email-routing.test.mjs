import test from "node:test";
import assert from "node:assert/strict";
import { classifyAndRouteEmail, isOtpMessage, isUnsubscribeRequest, chooseResponseDelayMinutes } from "../.test-build/router.js";

test("OTP/security mail bypasses all departments and is classified for direct forwarding", () => {
  const result = classifyAndRouteEmail({ to: "support@operavaglobal.com", from: "security@example.com", subject: "Your verification code" });
  assert.equal(result.disposition, "OTP_SECURITY_FORWARD");
  assert.deepEqual(result.departments, []);
  assert.equal(result.priority, "critical");
  assert.equal(isOtpMessage({ to: "support@operavaglobal.com", subject: "Notice", headers: { "X-Operava-OTP": "1" } }), true);
});

test("recruitment and application status go to HR", () => {
  const recruitment = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "applicant@example.com", subject: "Job application - customer service" });
  assert.equal(recruitment.category, "recruitment");
  assert.ok(recruitment.departments.includes("hr"));
  const status = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "applicant@example.com", subject: "Can I get my application status?" });
  assert.equal(status.category, "application_status");
  assert.deepEqual(status.departments, ["hr"]);
});

test("employment verification is routed to HR, Compliance and Legal with mandatory human review", () => {
  const result = classifyAndRouteEmail({ to: "hr@operavaglobal.com", from: "verifier@example.com", subject: "Employment verification request" });
  assert.equal(result.category, "employment_verification");
  assert.deepEqual(result.departments, ["hr", "compliance", "legal"]);
  assert.equal(result.requiresHumanReview, true);
});

test("service enquiries coordinate Sales, Operations, Finance and Support", () => {
  const result = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "client@example.com", subject: "Please send pricing for BPO and IT support" });
  assert.equal(result.category, "service_enquiry");
  assert.deepEqual(result.departments, ["sales", "operations", "finance", "support"]);
  assert.equal(result.requiresHumanReview, true);
});

test("partnership and vendor service offers route differently", () => {
  const partnership = classifyAndRouteEmail({ to: "partnerships@operavaglobal.com", from: "partner@example.com", subject: "Strategic partnership proposal" });
  assert.deepEqual(partnership.departments, ["sales", "operations", "legal"]);
  const vendor = classifyAndRouteEmail({ to: "partnerships@operavaglobal.com", from: "vendor@example.com", subject: "We offer our services as a supplier" });
  assert.equal(vendor.category, "service_offering");
});

test("unsubscribe requests are suppressed and deleted", () => {
  const result = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "contact@example.com", subject: "Please unsubscribe me from your newsletter" });
  assert.equal(result.disposition, "UNSUBSCRIBE_SUPPRESS_AND_DELETE");
  assert.equal(isUnsubscribeRequest({ subject: "Unsubscribe", bodyText: "" }), true);
});

test("irrelevant promotional pitches are dropped and deleted", () => {
  const result = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "sales@seo-agency.example", subject: "SEO backlinks and guest post package" });
  assert.equal(result.disposition, "DROP_IRRELEVANT_MARKETING");
  assert.deepEqual(result.departments, []);
});

test("unclassified correspondence is retained for manual triage", () => {
  const result = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "person@example.com", subject: "A question about your company" });
  assert.equal(result.disposition, "QUEUE_DEPARTMENT_REVIEW");
  assert.deepEqual(result.departments, ["support", "operations"]);
});

test("response delay is independently variable from 8 through 18 minutes", () => {
  assert.equal(chooseResponseDelayMinutes(0), 8);
  assert.equal(chooseResponseDelayMinutes(0.999), 18);
  for (const x of [0.1, 0.2, 0.5, 0.8]) assert.ok(chooseResponseDelayMinutes(x) >= 8 && chooseResponseDelayMinutes(x) <= 18);
});


test("VIP client alias routes to the dedicated VIP coordination group", () => {
  const result = classifyAndRouteEmail({ to: "client.vip@operavaglobal.com", from: "vip@example.com", subject: "Service request" });
  assert.equal(result.category, "vip");
  assert.deepEqual(result.departments, ["sales", "operations", "support"]);
  assert.equal(result.priority, "high");
});

test("OTP/security phrase in the message body is treated as sensitive", () => {
  const result = classifyAndRouteEmail({ to: "hello@operavaglobal.com", from: "security@example.com", subject: "Account notice", bodyText: "Your one-time password is 123456." });
  assert.equal(result.disposition, "OTP_SECURITY_FORWARD");
  assert.deepEqual(result.departments, []);
});
