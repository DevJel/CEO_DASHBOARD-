import type { AccessClaims, Env } from "./types.js";
import { buildHtmlResponse, createRequestId, json, privateJson } from "./lib/http.js";
import { cachedMcp, mcpRequest, mcpRestReport, probeMcpReadiness } from "./lib/mcp-client.js";
import { handleEmailPolicyRoute } from "./lib/email-policy-routes.js";
import { handleCeoActionRoute } from "./lib/ceo-action-routes.js";
import { checkRateLimit, getClientKey, rateLimitHeaders } from "./lib/rate-limit.js";
import {
  ALLOWED_MCP_RESOURCES,
  asArrayBuffer,
  isAllowedEmailReviewPath,
  isValidReportId,
  READ_ONLY_MCP_TOOLS,
  sanitizePublicError,
  timingSafeStringEqual
} from "./lib/security-validators.js";
import { html } from "./ui/dashboard.js";

export { html };

const encoder = new TextEncoder();
const JWKS_TTL_MS = 3600_000;
const MAX_JWKS_KEYS = 16;
const keyCache = new Map<string, { key: CryptoKey; expires: number }>();

function b64url(input: string): Uint8Array {
  const raw = atob(input.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function verifyAccess(request: Request, env: Env): Promise<AccessClaims> {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || token.length < 100 || token.length > 8192 || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    throw new Error("Cloudflare Access authentication is required.");
  }
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) {
    throw new Error("Invalid Access assertion.");
  }
  const header = JSON.parse(new TextDecoder().decode(b64url(parts[0]))) as { kid?: string; alg?: string };
  const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1]))) as AccessClaims;
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Access token.");
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    typeof claims.exp !== "number" ||
    !Number.isInteger(claims.exp) ||
    claims.exp <= nowSeconds ||
    (claims.nbf && (!Number.isInteger(claims.nbf) || claims.nbf > nowSeconds + 30)) ||
    typeof claims.sub !== "string" ||
    !claims.sub ||
    typeof claims.email !== "string" ||
    !claims.email.trim() ||
    claims.email_verified === false
  ) {
    throw new Error("Access assertion is expired or invalid.");
  }
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  if (claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(env.ACCESS_AUD)) {
    throw new Error("Access token issuer or audience mismatch.");
  }

  let cached = keyCache.get(header.kid);
  let key = cached && cached.expires > Date.now() ? cached.key : undefined;
  if (!key) {
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error("Unable to retrieve Cloudflare Access signing keys.");
    const jwks = (await response.json()) as {
      keys?: Array<JsonWebKey & { kid?: string; use?: string; alg?: string }>;
    };
    if (!Array.isArray(jwks.keys)) throw new Error("Cloudflare Access signing keys are malformed.");
    const jwk = jwks.keys.find(
      item => item.kid === header.kid && (!item.use || item.use === "sig") && (!item.alg || item.alg === "RS256")
    );
    if (!jwk) throw new Error("Unknown or unsupported Access signing key.");
    key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    if (keyCache.size >= MAX_JWKS_KEYS) {
      const oldest = keyCache.keys().next().value;
      if (oldest) keyCache.delete(oldest);
    }
    keyCache.set(header.kid, { key, expires: Date.now() + JWKS_TTL_MS });
  }

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    asArrayBuffer(b64url(parts[2])),
    asArrayBuffer(encoder.encode(`${parts[0]}.${parts[1]}`))
  );
  if (!valid) throw new Error("Access assertion signature is invalid.");

  const adminEmail = (await env.ADMIN_EMAIL.get()).trim().toLowerCase();
  if (!adminEmail || !claims.email || !(await timingSafeStringEqual(claims.email.trim().toLowerCase(), adminEmail))) {
    throw new Error("This identity is not authorized for the CEO dashboard.");
  }
  return claims;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestId = createRequestId();
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { "allow": "GET, POST, OPTIONS" } });
    }

    // Sliding-window rate limiting for dashboard API traffic.
    if (url.pathname.startsWith("/api/")) {
      const clientKey = getClientKey(request);
      const isWrite = request.method === "POST";
      const rl = checkRateLimit(
        `worker:${isWrite ? "w" : "r"}:${clientKey}`,
        isWrite ? 60 : 180,
        60_000
      );
      if (!rl.allowed) {
        return json(
          { error: "Too many requests. Please wait and try again." },
          429,
          rateLimitHeaders(rl),
          requestId
        );
      }
    }

    // Same-origin protection and payload size limits for every state-changing dashboard API request.
    if (request.method === "POST" && url.pathname.startsWith("/api/")) {
      if (request.headers.get("origin") !== url.origin) {
        return json({ error: "Cross-origin request blocked." }, 403, {}, requestId);
      }
      const declaredLength = Number(request.headers.get("content-length") || 0);
      if (declaredLength > 32768) {
        return json({ error: "Request body too large." }, 413, {}, requestId);
      }
      if (await request.clone().arrayBuffer().then(body => body.byteLength) > 32768) {
        return json({ error: "Request body too large." }, 413, {}, requestId);
      }
    }

    if (url.pathname === "/healthz" && request.method === "GET") {
      return json({ ok: true, service: "ceo-dashboard-worker" }, 200, {}, requestId);
    }

    if (url.pathname === "/readyz" && request.method === "GET") {
      const readiness = await probeMcpReadiness(env);
      return json(
        { ok: readiness.ok, service: "ceo-dashboard-worker", mcp: readiness.mcp, database: readiness.database },
        readiness.status,
        {},
        requestId
      );
    }

    if (url.pathname === "/" && request.method === "GET") {
      try {
        await verifyAccess(request, env);
        // Preserves frame-src 'self', cache-control: private, no-store, and strict CSP nonce headers.
        return buildHtmlResponse(html, { requestId });
      } catch (error) {
        const message = sanitizePublicError(
          error instanceof Error ? error.message : "Cloudflare Access authentication is required."
        );
        return json({ error: message }, message.includes("authentication is required") ? 401 : 403);
      }
    }

    if (url.pathname.startsWith("/api/email-review/")) {
      if (!["GET", "POST"].includes(request.method)) {
        return json({ error: "Method not allowed." }, 405, {}, requestId);
      }
      const accessAssertion = request.headers.get("cf-access-jwt-assertion");
      if (!accessAssertion) {
        return json({ error: "Cloudflare Access authentication is required." }, 401, {}, requestId);
      }
      try {
        await verifyAccess(request, env);
      } catch (error) {
        const message = sanitizePublicError(error instanceof Error ? error.message : "Access assertion is invalid.");
        return json({ error: message }, message.includes("authentication is required") ? 401 : 403);
      }
      if (!isAllowedEmailReviewPath(url.pathname)) {
        return json({ error: "Email review endpoint is not allowed." }, 404, {}, requestId);
      }
      try {
        const proxyToken = await env.EMAIL_REVIEW_PROXY_TOKEN.get().catch(() => "");
        if (!proxyToken || proxyToken.length < 32) {
          return json({ error: "Email review proxy authentication is not configured." }, 503, {}, requestId);
        }
        const targetPath = url.pathname.replace(/^\/api\/email-review/, "/api");
        const target = new URL(targetPath + url.search, "https://im-the-ceo-email-handler.imtheceomcp.workers.dev");
        const headers = new Headers({
          authorization: "Bearer " + accessAssertion,
          "x-ceo-email-proxy-token": proxyToken,
          accept: "application/json"
        });
        const contentType = request.headers.get("content-type");
        if (contentType) headers.set("content-type", contentType);
        const body = request.method === "GET" ? undefined : await request.arrayBuffer();
        if (body && body.byteLength > 16000) {
          return json({ error: "Request body too large." }, 413, {}, requestId);
        }
        const upstream = await fetch(
          new Request(target, {
            method: request.method,
            headers,
            body,
            redirect: "error",
            signal: AbortSignal.timeout(10000)
          })
        );
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            "content-type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
            "referrer-policy": "no-referrer",
            "x-request-id": requestId
          }
        });
      } catch {
        return json({ error: "The email review service is temporarily unavailable." }, 502, {}, requestId);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      if (!["GET", "POST"].includes(request.method)) {
        return json({ error: "Method not allowed." }, 405, {}, requestId);
      }
      try {
        const claims = await verifyAccess(request, env);

        if (url.pathname === "/api/readiness" && request.method === "GET") {
          const readiness = await probeMcpReadiness(env);
          return json(
            { ok: readiness.ok, dashboard: "authenticated", mcp: readiness.mcp, database: readiness.database },
            readiness.status,
            {},
            requestId
          );
        }

        const policyResponse = await handleEmailPolicyRoute(request, url, requestId);
        if (policyResponse) return policyResponse;

        const ceoActionResponse = await handleCeoActionRoute(
          request,
          url,
          claims.email || "ceo",
          requestId,
          "authenticated_worker"
        );
        if (ceoActionResponse) return ceoActionResponse;

        if (url.pathname === "/api/overview" && request.method === "GET") {
          const dashboard = await cachedMcp(`${claims.sub}:dashboard`, async () => {
            const result = (await mcpRequest(env, "resources/read", { uri: "mcp://ceo/dashboard" })) as {
              contents?: Array<{ text?: string }>;
            };
            const textValue = result?.contents?.find(item => typeof item.text === "string")?.text;
            if (!textValue) throw new Error("MCP dashboard resource returned no readable content.");
            try {
              return JSON.parse(textValue);
            } catch {
              throw new Error("MCP dashboard resource is not valid JSON.");
            }
          });
          return privateJson(
            {
              dashboard,
              source: "IM_THE_CEO_MCP",
              reviewEvidence: "Only source-provided dual-review status is recognized; dashboard does not create approvals."
            },
            request,
            5,
            requestId
          );
        }

        if (url.pathname === "/api/resources" && request.method === "GET") {
          const resources = await cachedMcp(`${claims.sub}:resources`, () => mcpRequest(env, "resources/list"), 30000);
          return privateJson({ resources, source: "IM_THE_CEO_MCP" }, request, 30, requestId);
        }

        if (url.pathname === "/api/resource" && request.method === "GET") {
          const uri = url.searchParams.get("uri");
          if (!uri || !uri.startsWith("mcp://")) {
            return json({ error: "A valid MCP resource URI is required." }, 400, {}, requestId);
          }
          if (!ALLOWED_MCP_RESOURCES.has(uri)) {
            return json({ error: "Resource is not exposed to the CEO dashboard client." }, 403, {}, requestId);
          }
          const result = (await cachedMcp(
            `${claims.sub}:resource:${uri}`,
            () => mcpRequest(env, "resources/read", { uri }),
            uri === "mcp://ceo/private-memory" ? 1000 : 5000
          )) as { contents?: Array<{ text?: string; [key: string]: unknown }> };
          const contents = Array.isArray(result?.contents) ? result.contents : [];
          const resource = contents.map(item => {
            if (typeof item.text !== "string") return item;
            try {
              return { ...item, data: JSON.parse(item.text), text: undefined };
            } catch {
              return item;
            }
          });
          return privateJson(
            { resource, source: "IM_THE_CEO_MCP" },
            request,
            uri === "mcp://ceo/private-memory" ? 0 : 5,
            requestId
          );
        }

        if (url.pathname === "/api/tools" && request.method === "GET") {
          const tools = await cachedMcp(`${claims.sub}:tools`, () => mcpRequest(env, "tools/list"), 30000);
          return privateJson({ tools, source: "IM_THE_CEO_MCP" }, request, 30, requestId);
        }

        if (url.pathname === "/api/report" && request.method === "GET") {
          const id = url.searchParams.get("id") || "";
          if (!isValidReportId(id)) {
            return json({ error: "A valid report ID is required." }, 400, {}, requestId);
          }
          const report = await mcpRestReport(env, `/v1/reports/${id}`);
          return privateJson({ report, source: "IM_THE_CEO_MCP" }, request, 0, requestId);
        }

        if (url.pathname === "/api/tool" && request.method === "POST") {
          const raw = await request.text();
          if (raw.length > 16000) return json({ error: "Request body too large." }, 413, {}, requestId);
          let body: { name?: string; arguments?: Record<string, unknown> };
          try {
            const parsed: unknown = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
              return json({ error: "Invalid JSON request." }, 400, {}, requestId);
            }
            body = parsed as { name?: string; arguments?: Record<string, unknown> };
          } catch {
            return json({ error: "Invalid JSON request." }, 400, {}, requestId);
          }
          if (!body.name || !READ_ONLY_MCP_TOOLS.has(body.name)) {
            return json(
              { error: "Tool not permitted through this dashboard API. Only approved read-only tools are enabled." },
              403,
              {},
              requestId
            );
          }
          const result = await mcpRequest(env, "tools/call", {
            name: body.name,
            arguments: body.arguments && typeof body.arguments === "object" && !Array.isArray(body.arguments) ? body.arguments : {}
          });
          return json({ result, source: "IM_THE_CEO_MCP", invokedBy: claims.email, tool: body.name }, 200, {}, requestId);
        }

        return json({ error: "Not found." }, 404, {}, requestId);
      } catch (error) {
        const message = sanitizePublicError(error instanceof Error ? error.message : "Request failed.");
        const status =
          message.includes("Access") || message.includes("authorized") || message.includes("assertion") ? 403 : 502;
        return json(
          { error: status === 403 ? message : "The executive data service is temporarily unavailable." },
          status,
          {},
          requestId
        );
      }
    }

    return json({ error: "Not found." }, 404, {}, requestId);
  }
};
