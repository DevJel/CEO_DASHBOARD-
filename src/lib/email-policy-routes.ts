import {
  assessInboundEmail,
  COMMUNICATION_TEMPLATES,
  DEPARTMENT_ALIASES,
  EMAIL_HANDLING_POLICY_VERSION,
  EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS,
  EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS,
  evaluateEmploymentVerification,
  SLA_MINUTES
} from "../departments/email-handling/index.js";
import { json, privateJson } from "./http.js";
import { hasUnsafeObjectKeys, isJsonContentType } from "./security-validators.js";

const VALID_DEPARTMENTS = new Set<string>(Object.keys(DEPARTMENT_ALIASES));
const VALID_PRIORITIES = new Set<string>(Object.keys(SLA_MINUTES));
const RISK_KEYS = [
  "legalThreat",
  "regulatoryConcern",
  "privacyRisk",
  "reputationalRisk",
  "executiveInvolvement",
  "fraudIndicator",
  "authenticityConcern"
] as const;
const VERIFICATION_BOOL_KEYS = [
  "requesterIdentityVerified",
  "purposeVerified",
  "employeeConsentValid",
  "legallyRequired"
] as const;
const ALLOWED_INPUT_FIELDS = new Set<string>([
  ...EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS,
  ...EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS
]);

export async function handleEmailPolicyRoute(
  request: Request,
  url: URL,
  requestId?: string
): Promise<Response | null> {
  if (url.pathname === "/api/email-policy" && request.method === "GET") {
    return privateJson(
      {
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        department: "Email Handling Team",
        externalSenderPolicy: "Use official department aliases only; EHT remains invisible to external recipients.",
        departments: DEPARTMENT_ALIASES,
        slaFirstResponseMinutes: SLA_MINUTES,
        employmentVerification: {
          allowedFields: EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS,
          prohibitedFields: EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS,
          requireValidConsentOrVerifiedLegalBasis: true,
          requireRequesterAndPurposeVerification: true,
          requireHrAndComplianceApproval: true
        },
        source: "CEO_DASHBOARD_LOCAL_POLICY"
      },
      request,
      0,
      requestId
    );
  }

  if (url.pathname === "/api/email-policy/templates" && request.method === "GET") {
    return privateJson(
      {
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        templates: COMMUNICATION_TEMPLATES,
        signatureFormat:
          "[Authorized Employee Name]\n[Department Name]\nOperava Global\n[Official Department Alias]\nwww.operavaglobal.com",
        confidentialityFooter:
          "This email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you have received this communication in error, please notify the sender immediately and delete the message. © Operava Global. All Rights Reserved."
      },
      request,
      0,
      requestId
    );
  }

  if (url.pathname === "/api/email-policy/assess-inbound" && request.method === "POST") {
    if (!isJsonContentType(request)) {
      return json({ error: "Content-Type must be application/json." }, 415, {}, requestId);
    }
    const raw = await request.text();
    if (raw.length > 4096) return json({ error: "Request body too large." }, 413, {}, requestId);
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || hasUnsafeObjectKeys(parsed)) {
        return json({ error: "Invalid JSON request." }, 400, {}, requestId);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON request." }, 400, {}, requestId);
    }

    if (
      typeof body.department !== "string" ||
      !VALID_DEPARTMENTS.has(body.department) ||
      typeof body.priority !== "string" ||
      !VALID_PRIORITIES.has(body.priority)
    ) {
      return json({ error: "A recognized department and priority are required." }, 400, {}, requestId);
    }

    if (RISK_KEYS.some(key => body[key] !== undefined && typeof body[key] !== "boolean")) {
      return json({ error: "Risk indicators must be boolean values." }, 400, {}, requestId);
    }

    const assessment = assessInboundEmail({
      department: body.department as keyof typeof DEPARTMENT_ALIASES,
      priority: body.priority as keyof typeof SLA_MINUTES,
      legalThreat: body.legalThreat as boolean | undefined,
      regulatoryConcern: body.regulatoryConcern as boolean | undefined,
      privacyRisk: body.privacyRisk as boolean | undefined,
      reputationalRisk: body.reputationalRisk as boolean | undefined,
      executiveInvolvement: body.executiveInvolvement as boolean | undefined,
      fraudIndicator: body.fraudIndicator as boolean | undefined,
      authenticityConcern: body.authenticityConcern as boolean | undefined
    });

    return privateJson(
      {
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        assessment,
        source: "CEO_DASHBOARD_LOCAL_POLICY",
        automatedSend: false
      },
      request,
      0,
      requestId
    );
  }

  if (url.pathname === "/api/email-policy/evaluate" && request.method === "POST") {
    if (!isJsonContentType(request)) {
      return json({ error: "Content-Type must be application/json." }, 415, {}, requestId);
    }
    const raw = await request.text();
    if (raw.length > 8192) return json({ error: "Request body too large." }, 413, {}, requestId);
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || hasUnsafeObjectKeys(parsed)) {
        return json({ error: "Invalid JSON request." }, 400, {}, requestId);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON request." }, 400, {}, requestId);
    }

    if (
      VERIFICATION_BOOL_KEYS.some(key => typeof body[key] !== "boolean") ||
      !["verified", "uncertain", "failed"].includes(String(body.authenticity)) ||
      !["clear", "suspicious", "failed"].includes(String(body.integrity)) ||
      !Array.isArray(body.requestedFields) ||
      body.requestedFields.length > 10 ||
      body.requestedFields.some(value => typeof value !== "string" || value.length > 80)
    ) {
      return json({ error: "Invalid employment-verification assessment." }, 400, {}, requestId);
    }

    const requestedFields = body.requestedFields as string[];
    if (requestedFields.some(value => !ALLOWED_INPUT_FIELDS.has(value))) {
      return json(
        { error: "Requested field is not recognized by the policy registry." },
        400,
        {},
        requestId
      );
    }

    const decision = evaluateEmploymentVerification({
      requesterIdentityVerified: body.requesterIdentityVerified as boolean,
      purposeVerified: body.purposeVerified as boolean,
      employeeConsentValid: body.employeeConsentValid as boolean,
      legallyRequired: body.legallyRequired as boolean,
      authenticity: body.authenticity as "verified" | "uncertain" | "failed",
      integrity: body.integrity as "clear" | "suspicious" | "failed",
      requestedFields,
      // Approval booleans are deliberately never accepted from callers.
      hrApproval: false,
      complianceApproval: false
    });

    return privateJson(
      {
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        decision,
        approvalEvidence: "NOT_CONNECTED",
        releasePermitted: false,
        message: "This endpoint is a policy assessment aid only. It cannot authorize disclosure or send email."
      },
      request,
      0,
      requestId
    );
  }

  return null;
}
