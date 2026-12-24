import http, { type IncomingMessage, type ServerResponse } from "node:http";
import crypto from "node:crypto";
import worker, { html } from "./src/index.js";
import {
  assessInboundEmail,
  COMMUNICATION_TEMPLATES,
  DEPARTMENT_ALIASES,
  EMAIL_HANDLING_POLICY_VERSION,
  EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS,
  EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS,
  evaluateEmploymentVerification,
  SLA_MINUTES
} from "./src/departments/email-handling/index.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const STRICT_ACCESS_ONLY = process.env.STRICT_ACCESS_ONLY === "true";
const MAX_LOCAL_BODY_BYTES = 32768;

const secretBinding = (name: string) => ({
  async get(): Promise<string> {
    return process.env[name] || "";
  }
});

const env = {
  MCP_URL: secretBinding("MCP_URL"),
  MCP_TOKEN: secretBinding("MCP_TOKEN"),
  EMAIL_REVIEW_PROXY_TOKEN: secretBinding("EMAIL_REVIEW_PROXY_TOKEN"),
  ACCESS_TEAM_DOMAIN: process.env.ACCESS_TEAM_DOMAIN || "imtheceomcp.cloudflareaccess.com",
  ACCESS_AUD: process.env.ACCESS_AUD || "",
  ADMIN_EMAIL: secretBinding("ADMIN_EMAIL"),
  MCP_PROTOCOL: process.env.MCP_PROTOCOL || "streamable-http"
};

function jsonResponse(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...extra
    }
  });
}

function buildRequestUrl(req: IncomingMessage): string {
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : (protoHeader || "http").split(",")[0].trim();
  const hostHeader = req.headers["x-forwarded-host"] || req.headers.host;
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader || `127.0.0.1:${PORT}`).split(",")[0].trim();
  return `${proto}://${host}${req.url || "/"}`;
}

async function readBodyBuffer(req: IncomingMessage, maxBytes = MAX_LOCAL_BODY_BYTES): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > maxBytes) {
      const err = new Error("Request body too large.") as Error & { status?: number };
      err.status = 413;
      throw err;
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

async function handleLocalPreview(request: Request, url: URL): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { allow: "GET, POST, OPTIONS" } });
  }

  if (url.pathname === "/favicon.ico" && request.method === "GET") {
    return new Response(null, { status: 204 });
  }

  if (url.pathname === "/healthz" || url.pathname === "/readyz") {
    return worker.fetch(request, env);
  }

  if (url.pathname === "/" && request.method === "GET") {
    const nonce = crypto.randomBytes(18).toString("base64");
    const page = html
      .replace("<style>", `<style nonce="${nonce}">`)
      .replace("<script>", `<script nonce="${nonce}">`);
    return new Response(page, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-store",
        "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; frame-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'; font-src 'self'`,
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
        "permissions-policy": "camera=(), microphone=(), geolocation=()"
      }
    });
  }

  if (url.pathname.startsWith("/api/")) {
    if (!["GET", "POST"].includes(request.method)) {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    if (request.method === "POST") {
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) {
        return jsonResponse({ error: "Cross-origin request blocked." }, 403);
      }
    }

    if (url.pathname === "/api/readiness" && request.method === "GET") {
      const mcpUrl = await env.MCP_URL.get();
      const mcpToken = await env.MCP_TOKEN.get();
      if (!mcpUrl || !mcpToken) {
        return jsonResponse(
          { ok: false, dashboard: "local_preview", mcp: "credentials_unavailable", database: "unknown" },
          503
        );
      }
      return worker.fetch(request, env);
    }

    if (url.pathname === "/api/email-policy" && request.method === "GET") {
      return jsonResponse({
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
      });
    }

    if (url.pathname === "/api/email-policy/templates" && request.method === "GET") {
      return jsonResponse({
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        templates: COMMUNICATION_TEMPLATES,
        signatureFormat:
          "[Authorized Employee Name]\n[Department Name]\nOperava Global\n[Official Department Alias]\nwww.operavaglobal.com",
        confidentialityFooter:
          "This email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you have received this communication in error, please notify the sender immediately and delete the message. © Operava Global. All Rights Reserved."
      });
    }

    if (url.pathname === "/api/email-policy/assess-inbound" && request.method === "POST") {
      const raw = await request.text();
      if (raw.length > 4096) return jsonResponse({ error: "Request body too large." }, 413);
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: "Invalid JSON request." }, 400);
      }
      const departments = new Set(Object.keys(DEPARTMENT_ALIASES));
      const priorities = new Set(Object.keys(SLA_MINUTES));
      if (
        typeof body.department !== "string" ||
        !departments.has(body.department) ||
        typeof body.priority !== "string" ||
        !priorities.has(body.priority)
      ) {
        return jsonResponse({ error: "A recognized department and priority are required." }, 400);
      }
      const riskKeys = [
        "legalThreat",
        "regulatoryConcern",
        "privacyRisk",
        "reputationalRisk",
        "executiveInvolvement",
        "fraudIndicator",
        "authenticityConcern"
      ];
      if (riskKeys.some(key => body[key] !== undefined && typeof body[key] !== "boolean")) {
        return jsonResponse({ error: "Risk indicators must be boolean values." }, 400);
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
      return jsonResponse({
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        assessment,
        source: "CEO_DASHBOARD_LOCAL_POLICY",
        automatedSend: false
      });
    }

    if (url.pathname === "/api/email-policy/evaluate" && request.method === "POST") {
      const raw = await request.text();
      if (raw.length > 8192) return jsonResponse({ error: "Request body too large." }, 413);
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return jsonResponse({ error: "Invalid JSON request." }, 400);
      }
      const boolKeys = [
        "requesterIdentityVerified",
        "purposeVerified",
        "employeeConsentValid",
        "legallyRequired"
      ];
      if (
        boolKeys.some(key => typeof body[key] !== "boolean") ||
        !["verified", "uncertain", "failed"].includes(String(body.authenticity)) ||
        !["clear", "suspicious", "failed"].includes(String(body.integrity)) ||
        !Array.isArray(body.requestedFields) ||
        body.requestedFields.length > 10 ||
        body.requestedFields.some(value => typeof value !== "string" || value.length > 80)
      ) {
        return jsonResponse({ error: "Invalid employment-verification assessment." }, 400);
      }
      const requestedFields = body.requestedFields as string[];
      const allowedInputFields = new Set<string>([
        ...EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS,
        ...EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS
      ]);
      if (requestedFields.some(value => !allowedInputFields.has(value))) {
        return jsonResponse({ error: "Requested field is not recognized by the policy registry." }, 400);
      }
      const decision = evaluateEmploymentVerification({
        requesterIdentityVerified: body.requesterIdentityVerified as boolean,
        purposeVerified: body.purposeVerified as boolean,
        employeeConsentValid: body.employeeConsentValid as boolean,
        legallyRequired: body.legallyRequired as boolean,
        authenticity: body.authenticity as "verified" | "uncertain" | "failed",
        integrity: body.integrity as "clear" | "suspicious" | "failed",
        requestedFields,
        hrApproval: false,
        complianceApproval: false
      });
      return jsonResponse({
        policyVersion: EMAIL_HANDLING_POLICY_VERSION,
        decision,
        approvalEvidence: "NOT_CONNECTED",
        releasePermitted: false,
        message: "This endpoint is a policy assessment aid only. It cannot authorize disclosure or send email."
      });
    }

    return jsonResponse(
      {
        error:
          "Live executive backend services are not configured in this local preview environment. Set MCP_URL, MCP_TOKEN, ADMIN_EMAIL, and EMAIL_REVIEW_PROXY_TOKEN to connect."
      },
      503
    );
  }

  return jsonResponse({ error: "Not found." }, 404);
}

const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
  try {
    const requestUrl = buildRequestUrl(req);
    const url = new URL(requestUrl);
    const method = req.method || "GET";
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else if (value !== undefined) {
        headers.set(key, value);
      }
    }

    const body = ["GET", "HEAD"].includes(method) ? undefined : await readBodyBuffer(req);
    const request = new Request(requestUrl, {
      method,
      headers,
      body: body ? new Uint8Array(body) : undefined
    });

    const hasAccessAssertion = Boolean(req.headers["cf-access-jwt-assertion"]);
    const response =
      STRICT_ACCESS_ONLY || hasAccessAssertion
        ? await worker.fetch(request, env)
        : await handleLocalPreview(request, url);

    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const responseBuffer = Buffer.from(await response.arrayBuffer());
    res.end(responseBuffer);
  } catch (error) {
    const status = (error as { status?: number })?.status || 500;
    res.statusCode = status;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.end(
      JSON.stringify({
        error: status === 413 ? "Request body too large." : "Unexpected server error."
      })
    );
  }
});

server.listen(PORT, HOST, () => {
  console.log(`CEO Command Dashboard listening on http://${HOST}:${PORT}`);
});
