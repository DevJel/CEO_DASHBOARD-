import type { ReportPayload } from "../types.js";

const encoder = new TextEncoder();

export const ALLOWED_MCP_ORIGIN = "https://im-the-ceo-mcp.imtheceomcp.workers.dev";
export const ALLOWED_MCP_PATH = "/mcp";
export const ALLOWED_EMAIL_HANDLER_ORIGIN = "https://im-the-ceo-email-handler.imtheceomcp.workers.dev";

export const ALLOWED_MCP_RESOURCES = new Set<string>([
  "mcp://ceo/dashboard",
  "mcp://ceo/private-memory",
  "mcp://reports/approved",
  "mcp://reports/pending",
  "mcp://learning/approved",
  "mcp://audit/recent",
  "mcp://organization/departments",
  "mcp://directives/recent"
]);

export const READ_ONLY_MCP_TOOLS = new Set<string>([
  "get_ceo_dashboard",
  "get_company_policy_stack",
  "check_approval_required"
]);

const SAFE_EMAIL_REVIEW_PATH = /^\/api\/email-review\/(?:review-queue|ai-playground|cases\/[A-Za-z0-9_-]{1,80}(?:\/(?:attachments\/\d{1,3}|response-draft|pdf-draft|response-pdf))?)$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b))
  ]);
  const viewA = new Uint8Array(digestA);
  const viewB = new Uint8Array(digestB);
  let diff = viewA.length ^ viewB.length;
  for (let i = 0; i < viewA.length && i < viewB.length; i++) {
    diff |= viewA[i] ^ viewB[i];
  }
  return diff === 0;
}

export function validateMcpEndpoint(rawUrl: string): URL {
  const endpoint = new URL(rawUrl);
  if (
    endpoint.protocol !== "https:" ||
    endpoint.origin !== ALLOWED_MCP_ORIGIN ||
    endpoint.pathname !== ALLOWED_MCP_PATH ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash
  ) {
    throw new Error("MCP endpoint does not match the approved HTTPS service.");
  }
  return endpoint;
}

export function isAllowedEmailReviewPath(pathname: string): boolean {
  if (!pathname.startsWith("/api/email-review/")) return false;
  if (pathname.includes("..") || pathname.includes("\\") || pathname.includes("//")) return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (decoded !== pathname || decoded.includes("..") || decoded.includes("\\")) return false;
  return SAFE_EMAIL_REVIEW_PATH.test(pathname);
}

export function isValidReportId(id: string): boolean {
  return UUID_PATTERN.test(id);
}

export function verifyDualReviewIntegrity(report: ReportPayload): void {
  if (report.status !== "approved") return;
  const approvedRoles = new Set(
    (Array.isArray(report.reviews) ? report.reviews : [])
      .filter(review => review?.decision === "approved" && typeof review.reviewer_role === "string")
      .map(review => review.reviewer_role as string)
  );
  if (!approvedRoles.has("general_manager") || !approvedRoles.has("work_quality_checker")) {
    throw new Error("Report approval integrity check failed.");
  }
}

export function sanitizePublicError(message: string): string {
  if (!message || message.length > 180) return "Request could not be completed.";
  if (/secret|token|password|key|stack|turso|sql/i.test(message)) {
    return "The service encountered a configuration error.";
  }
  return message;
}

const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function hasUnsafeObjectKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    return value.some(item => hasUnsafeObjectKeys(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (UNSAFE_OBJECT_KEYS.has(key)) return true;
    if (hasUnsafeObjectKeys((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

export function isJsonContentType(request: Request): boolean {
  const ct = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  return ct === "application/json";
}
