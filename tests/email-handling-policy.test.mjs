import test from "node:test";
import assert from "node:assert/strict";
import {
  assessInboundEmail,
  evaluateEmploymentVerification,
  EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS
} from "../.test-build/policy.js";

const base = {
  requesterIdentityVerified: true,
  purposeVerified: true,
  employeeConsentValid: true,
  legallyRequired: false,
  authenticity: "verified",
  integrity: "clear",
  hrApproval: true,
  complianceApproval: true,
  requestedFields: ["employee_name", "employment_start_date", "employment_status"]
};

test("employment verification rejects missing consent", () => {
  const result = evaluateEmploymentVerification({ ...base, employeeConsentValid: false });
  assert.equal(result.status, "REJECTED");
  assert.match(result.reason, /Authorization requirements/);
});

test("employment verification rejects failed document integrity", () => {
  const result = evaluateEmploymentVerification({ ...base, integrity: "failed" });
  assert.equal(result.status, "REJECTED");
  assert.match(result.reason, /integrity/);
});

test("uncertain authenticity is routed to manual review", () => {
  const result = evaluateEmploymentVerification({ ...base, authenticity: "uncertain" });
  assert.equal(result.status, "MANUAL_REVIEW");
});

test("standard verification releases only allowlisted fields", () => {
  const result = evaluateEmploymentVerification(base);
  assert.equal(result.status, "APPROVED");
  assert.deepEqual(result.allowedFields, ["employee_name", "employment_start_date", "employment_status"]);
  assert.deepEqual(result.prohibitedFieldsRequested, []);
});

test("requests containing prohibited fields are rejected without partial disclosure", () => {
  const result = evaluateEmploymentVerification({ ...base, requestedFields: ["employee_name", "salary"] });
  assert.equal(result.status, "REJECTED");
  assert.deepEqual(result.allowedFields, []);
  assert.match(result.reason, /prohibited/);
  assert.ok(EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS.includes("salary"));
});

test("empty or unknown disclosure scopes are rejected", () => {
  assert.equal(evaluateEmploymentVerification({ ...base, requestedFields: [] }).status, "REJECTED");
  assert.equal(evaluateEmploymentVerification({ ...base, requestedFields: ["employee_name", "unknown_field"] }).status, "REJECTED");
});

test("inbound assessment calculates SLA and mandatory escalation", () => {
  const result = assessInboundEmail({ department: "human_resources", priority: "critical", privacyRisk: true, fraudIndicator: true });
  assert.equal(result.externalIdentity.alias, "hr@operavaglobal.com");
  assert.equal(result.firstResponseTargetMinutes, 15);
  assert.equal(result.escalated, true);
  assert.deepEqual(result.escalationReasons, ["data_privacy_risk", "fraud_indicator"]);
});
