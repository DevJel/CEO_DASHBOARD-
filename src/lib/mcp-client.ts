import type { Env, McpEnvelope, ReportPayload } from "../types.js";
import { validateMcpEndpoint, verifyDualReviewIntegrity } from "./security-validators.js";

const mcpReadCache = new Map<string, { expires: number; value?: unknown; pending?: Promise<unknown> }>();
const MAX_CACHE_ENTRIES = 128;

export async function cachedMcp<T = unknown>(
  key: string,
  load: () => Promise<T>,
  ttl = 4000
): Promise<T> {
  const current = mcpReadCache.get(key);
  if (current?.value !== undefined && current.expires > Date.now()) {
    return current.value as T;
  }
  if (current?.pending) {
    return current.pending as Promise<T>;
  }
  const entry: { expires: number; value?: unknown; pending?: Promise<unknown> } = { expires: 0 };
  const pending = load()
    .then(value => {
      entry.value = value;
      entry.expires = Date.now() + ttl;
      entry.pending = undefined;
      return value;
    })
    .catch(error => {
      mcpReadCache.delete(key);
      throw error;
    });
  entry.pending = pending;
  mcpReadCache.set(key, entry);
  if (mcpReadCache.size > MAX_CACHE_ENTRIES) {
    const oldest = mcpReadCache.keys().next().value;
    if (oldest) mcpReadCache.delete(oldest);
  }
  return pending;
}

export async function probeMcpReadiness(env: Env): Promise<{
  ok: boolean;
  status: number;
  mcp: string;
  database: string;
}> {
  try {
    const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
    if (!mcpUrl || !mcpToken) {
      return { ok: false, status: 503, mcp: "credentials_unavailable", database: "unknown" };
    }
    let endpoint: URL;
    try {
      endpoint = validateMcpEndpoint(mcpUrl);
    } catch {
      return { ok: false, status: 503, mcp: "endpoint_not_allowed", database: "unknown" };
    }
    const response = await fetch(new URL("/readyz", endpoint.origin), {
      headers: { authorization: `Bearer ${mcpToken}`, accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000)
    });
    const state = (await response.json().catch(() => ({}))) as { ok?: boolean; database?: string };
    const ready = response.ok && state.ok === true;
    return {
      ok: ready,
      status: ready ? 200 : 503,
      mcp: response.ok ? "ready" : "not_ready",
      database: state.database || "unavailable"
    };
  } catch {
    return { ok: false, status: 503, mcp: "unavailable", database: "unknown" };
  }
}

export async function mcpRequest(
  env: Env,
  method: string,
  params?: Record<string, unknown>
): Promise<unknown> {
  const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
  if (!mcpUrl || !mcpToken) {
    throw new Error("MCP service credentials are not configured.");
  }
  const endpoint = validateMcpEndpoint(mcpUrl);
  const id = crypto.randomUUID();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${mcpToken}`,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params: params || {} }),
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`MCP request failed (HTTP ${response.status}).`);
  if (!(response.headers.get("content-type") || "").includes("application/json")) {
    throw new Error("MCP returned an unsupported response format.");
  }
  const payload = (await response.json()) as McpEnvelope;
  if (payload.id !== id) throw new Error("MCP response correlation failed.");
  if (payload.error) throw new Error(`MCP request denied (${payload.error.code}).`);
  if (!("result" in payload)) throw new Error("MCP response did not contain a result.");
  return payload.result;
}

export async function mcpRestReport(env: Env, path: string): Promise<ReportPayload> {
  const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
  if (!mcpUrl || !mcpToken) {
    throw new Error("MCP service credentials are not configured.");
  }
  const endpoint = validateMcpEndpoint(mcpUrl);
  const target = new URL(path, endpoint.origin);
  if (target.origin !== endpoint.origin || !target.pathname.startsWith("/v1/reports/")) {
    throw new Error("Report endpoint is not allowed.");
  }
  const response = await fetch(target, {
    method: "GET",
    headers: { authorization: `Bearer ${mcpToken}`, accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Report request failed (HTTP ${response.status}).`);
  if (!(response.headers.get("content-type") || "").includes("application/json")) {
    throw new Error("MCP returned an unsupported report format.");
  }
  const report = (await response.json()) as ReportPayload;
  verifyDualReviewIntegrity(report);
  return report;
}
