interface Env {
  MCP_URL: string;
  MCP_TOKEN: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  CEO_EMAILS?: string;
  MCP_PROTOCOL?: string;
}
interface AccessClaims { aud?: string[]; exp?: number; iss?: string; email?: string; sub?: string; }
interface McpEnvelope { jsonrpc: string; id?: number; method?: string; params?: Record<string, unknown>; result?: any; error?: { code: number; message: string }; }
const encoder = new TextEncoder();
const keyCache = new Map<string, CryptoKey>();

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function b64url(input: string): Uint8Array {
  const raw = atob(input.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
async function verifyAccess(request: Request, env: Env): Promise<AccessClaims> {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) throw new Error("Cloudflare Access authentication is required.");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid Access assertion.");
  const header = JSON.parse(new TextDecoder().decode(b64url(parts[0]))) as { kid?: string; alg?: string };
  const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1]))) as AccessClaims;
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported Access token.");
  if (!claims.exp || claims.exp <= Math.floor(Date.now() / 1000)) throw new Error("Access assertion expired.");
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN.replace(/^https?:\\/\\//, "").replace(/\\/$/, "")}`;
  if (claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(env.ACCESS_AUD)) throw new Error("Access token issuer or audience mismatch.");
  let key = keyCache.get(header.kid);
  if (!key) {
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error("Unable to retrieve Cloudflare Access signing keys.");
    const jwks = await response.json() as { keys: Array<JsonWebKey & { kid?: string }> };
    const jwk = jwks.keys.find(item => item.kid === header.kid);
    if (!jwk) throw new Error("Unknown Access signing key.");
    key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    keyCache.set(header.kid, key);
  }
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
  if (!valid) throw new Error("Access assertion signature is invalid.");
  const allowed = (env.CEO_EMAILS || "").split(",").map(v => v.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && (!claims.email || !allowed.includes(claims.email.toLowerCase()))) throw new Error("This identity is not authorized for the CEO dashboard.");
  return claims;
}

async function mcpRequest(env: Env, method: string, params?: Record<string, unknown>): Promise<any> {
  if (!env.MCP_URL || !env.MCP_TOKEN) throw new Error("MCP_URL and MCP_TOKEN Worker secrets are not configured.");
  const endpoint = new URL(env.MCP_URL);
  if (endpoint.protocol !== "https:") throw new Error("MCP endpoint must use HTTPS.");
  const headers = { authorization: `Bearer ${env.MCP_TOKEN}`, "content-type": "application/json", accept: "application/json, text/event-stream" };
  const post = async (body: McpEnvelope, extra: Record<string, string> = {}) => fetch(endpoint, { method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify(body), redirect: "error" });
  const init = await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "ceo-dashboard-worker", version: "1.0.0" } } });
  if (!init.ok) throw new Error(`MCP initialization failed (HTTP ${init.status}). Verify the endpoint, bearer token and supported transport.`);
  const sessionId = init.headers.get("mcp-session-id");
  const initType = init.headers.get("content-type") || "";
  let initBody = "";
  if (initType.includes("application/json")) initBody = await init.text();
  else if (initType.includes("text/event-stream")) initBody = await init.text();
  if (initBody.includes('"error"')) throw new Error("MCP initialization returned a protocol error.");
  const sessionHeaders = sessionId ? { "mcp-session-id": sessionId, "mcp-protocol-version": "2025-03-26" } : { "mcp-protocol-version": "2025-03-26" };
  const initialized = await post({ jsonrpc: "2.0", method: "notifications/initialized" }, sessionHeaders);
  if (!initialized.ok && initialized.status !== 202) throw new Error("MCP session initialization notification failed.");
  const response = await post({ jsonrpc: "2.0", id: 2, method, params: params || {} }, sessionHeaders);
  if (!response.ok) throw new Error(`MCP request failed (HTTP ${response.status}).`);
  const type = response.headers.get("content-type") || "";
  const body = await response.text();
  let payload: McpEnvelope | undefined;
  if (type.includes("application/json")) payload = JSON.parse(body) as McpEnvelope;
  else if (type.includes("text/event-stream")) {
    for (const line of body.split("\\n")) if (line.startsWith("data:")) {
      try { const candidate = JSON.parse(line.slice(5).trim()) as McpEnvelope; if (candidate.id === 2) payload = candidate; } catch { /* ignore SSE comments and non-JSON frames */ }
    }
  } else throw new Error("MCP endpoint returned an unsupported content type.");
  if (!payload) throw new Error("MCP endpoint returned no matching JSON-RPC response.");
  if (payload.error) throw new Error(`MCP error ${payload.error.code}: ${payload.error.message}`);
  return payload.result;
}

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#17191d"><title>CEO Executive Office</title>
<style>
:root{color-scheme:dark;--bg:#17191d;--panel:#202329;--line:#343941;--muted:#a5abb4;--text:#f4f5f6;--orange:#f28a32;--blue:#8bb8e8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}header{height:72px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 28px;position:sticky;top:0;background:#17191df2;backdrop-filter:blur(16px)}.brand{font-weight:750;letter-spacing:.08em}.brand span{color:var(--orange)}main{max-width:1400px;margin:auto;padding:30px 26px 60px}.eyebrow{color:var(--orange);font-size:11px;letter-spacing:.16em;font-weight:700}.heading{display:flex;justify-content:space-between;align-items:end;gap:16px;margin:8px 0 24px}h1{font-size:clamp(25px,4vw,36px);margin:4px 0;font-weight:650;letter-spacing:-.04em}.muted{color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.panel{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px;min-width:0}.metric{font-size:25px;font-weight:700;margin-top:8px}.section{margin-top:22px}.section h2{font-size:16px;margin:0 0 12px}.status{display:inline-flex;align-items:center;gap:7px;color:var(--muted);font-size:12px}.dot{width:7px;height:7px;border-radius:50%;background:#9ca3af}.dot.good{background:#3dbb83}.dot.warn{background:var(--orange)}.notice{border:1px solid #79512e;background:#33271d;color:#f2c49c;padding:12px 14px;border-radius:10px;margin:16px 0}.report{white-space:pre-wrap;overflow-wrap:anywhere;color:#d8dce2}.btn{background:var(--orange);color:#1c1b19;border:0;border-radius:8px;padding:9px 14px;font-weight:700;cursor:pointer}.btn:disabled{opacity:.5;cursor:wait}.empty{padding:26px;text-align:center;color:var(--muted)}footer{border-top:1px solid var(--line);padding:18px 28px;color:var(--muted);font-size:12px}@media(max-width:850px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}header{padding:0 16px}main{padding:22px 16px}}@media(max-width:480px){.grid{grid-template-columns:1fr 1fr}.panel{padding:14px}.heading{align-items:start;flex-direction:column}}
</style></head><body><header><div class="brand">CEO <span>EXECUTIVE OFFICE</span></div><div class="status"><i class="dot" id="connectionDot"></i><span id="connection">Connecting</span></div></header>
<main><div class="eyebrow">LEADERSHIP OVERVIEW</div><div class="heading"><div><h1>Executive Dashboard</h1><div class="muted">Department performance, decisions and reviewed reporting</div></div><button class="btn" id="refresh">Refresh data</button></div>
<div class="notice" id="gateNotice">Report publication status will be shown only when the MCP supplies verifiable GM and Work Quality Checker review evidence. Unreviewed information must not be treated as verified.</div>
<div class="grid"><div class="panel"><div class="muted">Open compliance items</div><div class="metric" id="compliance">—</div></div><div class="panel"><div class="muted">Pending CEO decisions</div><div class="metric" id="decisions">—</div></div><div class="panel"><div class="muted">Department reports</div><div class="metric" id="reports">—</div></div><div class="panel"><div class="muted">Data source</div><div class="metric" style="font-size:17px" id="source">MCP</div></div></div>
<section class="section"><h2>Executive information</h2><div class="panel" id="details"><div class="empty">Loading authorized MCP dashboard data…</div></div></section>
<section class="section"><h2>Review gate status</h2><div class="panel" id="gates"><div class="empty">Awaiting verifiable review metadata from MCP. This dashboard does not manufacture approvals.</div></div></section>
</main><footer>Private executive workspace · MCP-backed · Access-controlled</footer>
<script>
const el=id=>document.getElementById(id);const safe=v=>v==null?"—":String(v);
async function load(){el("refresh").disabled=true;el("connection").textContent="Connecting";try{const r=await fetch("/api/overview",{headers:{accept:"application/json"},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load dashboard");el("connection").textContent="MCP connected";el("connectionDot").className="dot good";const data=d.dashboard||d;const items=data.open_compliance_items||data.compliance_items||[];const decisions=data.pending_ceo_decisions||data.pending_decisions||[];const reports=data.reports||data.department_reports||[];el("compliance").textContent=Array.isArray(items)?items.length:safe(items);el("decisions").textContent=Array.isArray(decisions)?decisions.length:safe(decisions);el("reports").textContent=Array.isArray(reports)?reports.length:safe(reports);el("details").innerHTML="";const pre=document.createElement("pre");pre.className="report";pre.textContent=JSON.stringify(data,null,2);el("details").append(pre);const gate=data.review_gate||data.reporting_gate||null;if(gate&&gate.status){el("gates").textContent="Gate status: "+gate.status+" · GM: "+safe(gate.general_manager_status)+" · Quality: "+safe(gate.work_quality_checker_status);el("gateNotice").textContent=gate.status==="approved"?"Both required reviews are reported as approved by the MCP. Verify the report version and hash in the source record.":"Reports remain subject to the MCP review gate.";}else{el("gates").textContent="No verifiable dual-review metadata is exposed by the current MCP response. Reports are not certified by this dashboard.";}}catch(e){el("connection").textContent="Connection unavailable";el("connectionDot").className="dot warn";el("details").textContent=e.message;el("gates").textContent="Fail-closed: no report is presented as approved when review evidence is unavailable.";}finally{el("refresh").disabled=false;}}
el("refresh").addEventListener("click",load);load();
</script></body></html>`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "allow": "GET, OPTIONS" } });
    if (url.pathname === "/healthz" && request.method === "GET") return json({ ok: true, service: "ceo-dashboard-worker", mcpConfigured: Boolean(env.MCP_URL && env.MCP_TOKEN) });
    if (url.pathname === "/" && request.method === "GET") return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'", "referrer-policy": "no-referrer", "x-frame-options": "DENY" } });
    if (url.pathname.startsWith("/api/")) {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
      try {
        await verifyAccess(request, env);
        if (url.pathname === "/api/overview") {
          const result = await mcpRequest(env, "resources/read", { uri: "mcp://ceo/dashboard" });
          const textValue = result?.contents?.find((item: any) => item.mimeType === "application/json" || typeof item.text === "string")?.text;
          if (!textValue) return json({ error: "MCP dashboard resource returned no readable content." }, 502);
          let dashboard: unknown;
          try { dashboard = JSON.parse(textValue); } catch { return json({ error: "MCP dashboard resource is not valid JSON." }, 502); }
          return json({ dashboard, source: "IM_THE_CEO_MCP", fetchedAt: new Date().toISOString(), reviewEvidence: "Only source-provided metadata is recognized; dashboard does not create approvals." });
        }
        return json({ error: "Not found." }, 404);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Request failed.";
        const status = message.includes("Access") || message.includes("authorized") || message.includes("assertion") ? 403 : 502;
        return json({ error: message }, status);
      }
    }
    return json({ error: "Not found." }, 404);
  }
};
