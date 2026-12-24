import http, { type IncomingMessage, type ServerResponse } from "node:http";
import worker, { html } from "./src/index.js";
import type { Env } from "./src/types.js";
import { buildHtmlResponse, createRequestId, json } from "./src/lib/http.js";
import { handleEmailPolicyRoute } from "./src/lib/email-policy-routes.js";
import { handleCeoActionRoute } from "./src/lib/ceo-action-routes.js";
import { probeMcpReadiness } from "./src/lib/mcp-client.js";
import { checkRateLimit, getClientKey, rateLimitHeaders } from "./src/lib/rate-limit.js";

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const STRICT_ACCESS_ONLY = process.env.STRICT_ACCESS_ONLY === "true";
const MAX_LOCAL_BODY_BYTES = 32768;

const secretBinding = (name: string) => ({
  async get(): Promise<string> {
    return process.env[name] || "";
  }
});

const env: Env = {
  MCP_URL: secretBinding("MCP_URL"),
  MCP_TOKEN: secretBinding("MCP_TOKEN"),
  EMAIL_REVIEW_PROXY_TOKEN: secretBinding("EMAIL_REVIEW_PROXY_TOKEN"),
  ACCESS_TEAM_DOMAIN: process.env.ACCESS_TEAM_DOMAIN || "imtheceomcp.cloudflareaccess.com",
  ACCESS_AUD: process.env.ACCESS_AUD || "",
  ADMIN_EMAIL: secretBinding("ADMIN_EMAIL"),
  MCP_PROTOCOL: process.env.MCP_PROTOCOL || "streamable-http"
};

function buildRequestUrl(req: IncomingMessage): string {
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : (protoHeader || "http").split(",")[0].trim();
  const hostHeader = req.headers["x-forwarded-host"] || req.headers.host;
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader || `127.0.0.1:${PORT}`)
    .split(",")[0]
    .trim();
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
  const requestId = createRequestId();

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
    return buildHtmlResponse(html, { allowFraming: true, requestId });
  }

  if (url.pathname.startsWith("/api/")) {
    if (!["GET", "POST"].includes(request.method)) {
      return json({ error: "Method not allowed." }, 405, {}, requestId);
    }

    const clientKey = getClientKey(request, "local-preview");
    const isWrite = request.method === "POST";
    const rl = checkRateLimit(
      `node:${isWrite ? "w" : "r"}:${clientKey}`,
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

    if (request.method === "POST") {
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) {
        return json({ error: "Cross-origin request blocked." }, 403, {}, requestId);
      }
    }

    if (url.pathname === "/api/readiness" && request.method === "GET") {
      const readiness = await probeMcpReadiness(env);
      return json(
        { ok: readiness.ok, dashboard: "local_preview", mcp: readiness.mcp, database: readiness.database },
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
      "ceo-local-workspace",
      requestId,
      "local_governed_workspace"
    );
    if (ceoActionResponse) return ceoActionResponse;

    return json(
      {
        error:
          "Live executive backend services are not configured in this local preview environment. Set MCP_URL, MCP_TOKEN, ADMIN_EMAIL, and EMAIL_REVIEW_PROXY_TOKEN to connect."
      },
      503,
      {},
      requestId
    );
  }

  return json({ error: "Not found." }, 404, {}, requestId);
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
