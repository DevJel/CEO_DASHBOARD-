import { assessInboundEmail, COMMUNICATION_TEMPLATES, DEPARTMENT_ALIASES, EMAIL_HANDLING_POLICY_VERSION, EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS, EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS, evaluateEmploymentVerification, SLA_MINUTES } from "./departments/email-handling";
interface SecretBinding { get(): Promise<string>; }
interface Env {
  MCP_URL: SecretBinding;
  MCP_TOKEN: SecretBinding;
  EMAIL_REVIEW_PROXY_TOKEN: SecretBinding;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  ADMIN_EMAIL: SecretBinding;
  MCP_PROTOCOL?: string;
}
interface AccessClaims { aud?: string[]; exp?: number; nbf?: number; iss?: string; email?: string; email_verified?: boolean; sub?: string; }
interface McpEnvelope { jsonrpc: string; id?: number | string; method?: string; params?: Record<string, unknown>; result?: any; error?: { code: number; message: string }; }
const encoder = new TextEncoder();
const asArrayBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const keyCache = new Map<string, CryptoKey>();

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", ...extra } });
}
async function privateJson(data: unknown, request: Request, maxAge = 5): Promise<Response> {
  const body = JSON.stringify(data);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(body)));
  const etag = '"' + [...digest].map(b => b.toString(16).padStart(2, "0")).join("") + '"';
  const headers = { "cache-control": maxAge === 0 ? "private, no-store" : `private, max-age=${maxAge}, must-revalidate, stale-while-revalidate=10`, ...(maxAge === 0 ? {} : { "etag": etag }), "vary": "Cookie, CF-Access-JWT-Assertion", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers: { "content-type": "application/json; charset=utf-8", ...headers } });
}
const mcpReadCache = new Map<string, { expires: number; value?: any; pending?: Promise<any> }>();
async function cachedMcp(key: string, load: () => Promise<any>, ttl = 4000): Promise<any> {
  const current = mcpReadCache.get(key);
  if (current?.value !== undefined && current.expires > Date.now()) return current.value;
  if (current?.pending) return current.pending;
  const entry: { expires: number; value?: any; pending?: Promise<any> } = { expires: 0 };
  const pending = load().then(value => { entry.value = value; entry.expires = Date.now() + ttl; entry.pending = undefined; return value; })
    .catch(error => { mcpReadCache.delete(key); throw error; });
  entry.pending = pending;
  mcpReadCache.set(key, entry);
  if (mcpReadCache.size > 128) { const oldest = mcpReadCache.keys().next().value; if (oldest) mcpReadCache.delete(oldest); }
  return pending;
}
function b64url(input: string): Uint8Array {
  const raw = atob(input.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
async function verifyAccess(request: Request, env: Env): Promise<AccessClaims> {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || token.length < 100 || token.length > 8192 || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) throw new Error("Cloudflare Access authentication is required.");
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) throw new Error("Invalid Access assertion.");
  const header = JSON.parse(new TextDecoder().decode(b64url(parts[0]))) as { kid?: string; alg?: string };
  const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1]))) as AccessClaims;
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported Access token.");
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || !Number.isInteger(claims.exp) || claims.exp <= nowSeconds || (claims.nbf && (!Number.isInteger(claims.nbf) || claims.nbf > nowSeconds + 30)) || typeof claims.sub !== "string" || !claims.sub || typeof claims.email !== "string" || !claims.email.trim() || claims.email_verified === false) throw new Error("Access assertion is expired or invalid.");
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  if (claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(env.ACCESS_AUD)) throw new Error("Access token issuer or audience mismatch.");
  let key = keyCache.get(header.kid);
  if (!key) {
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { headers: { accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("Unable to retrieve Cloudflare Access signing keys.");
    const jwks = await response.json() as { keys?: Array<JsonWebKey & { kid?: string; use?: string; alg?: string }> };
    if (!Array.isArray(jwks.keys)) throw new Error("Cloudflare Access signing keys are malformed.");
    const jwk = jwks.keys.find(item => item.kid === header.kid && (!item.use || item.use === "sig") && (!item.alg || item.alg === "RS256"));
    if (!jwk) throw new Error("Unknown or unsupported Access signing key.");
    key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    keyCache.set(header.kid, key);
  }
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, asArrayBuffer(b64url(parts[2])), asArrayBuffer(encoder.encode(`${parts[0]}.${parts[1]}`)));
  if (!valid) throw new Error("Access assertion signature is invalid.");
  const adminEmail = (await env.ADMIN_EMAIL.get()).trim().toLowerCase();
  if (!adminEmail || !claims.email || claims.email.toLowerCase() !== adminEmail) throw new Error("This identity is not authorized for the CEO dashboard.");
  return claims;
}

async function mcpRequest(env: Env, method: string, params?: Record<string, unknown>): Promise<any> {
  const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
  if (!mcpUrl || !mcpToken) throw new Error("MCP service credentials are not configured.");
  const endpoint = new URL(mcpUrl);
  if (endpoint.protocol !== "https:" || endpoint.hostname !== "im-the-ceo-mcp.imtheceomcp.workers.dev" || endpoint.pathname !== "/mcp") throw new Error("MCP endpoint does not match the approved HTTPS service.");
  const id = crypto.randomUUID();
  const response = await fetch(endpoint, {
    method: "POST", headers: { authorization: `Bearer ${mcpToken}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params: params || {} }), redirect: "error", signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`MCP request failed (HTTP ${response.status}).`);
  if (!(response.headers.get("content-type") || "").includes("application/json")) throw new Error("MCP returned an unsupported response format.");
  const payload = await response.json() as McpEnvelope;
  if (payload.id !== id) throw new Error("MCP response correlation failed.");
  if (payload.error) throw new Error(`MCP request denied (${payload.error.code}).`);
  if (!("result" in payload)) throw new Error("MCP response did not contain a result.");
  return payload.result;
}

async function mcpRest(env: Env, path: string): Promise<any> {
  const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
  if (!mcpUrl || !mcpToken) throw new Error("MCP service credentials are not configured.");
  const endpoint = new URL(mcpUrl);
  if (endpoint.protocol !== "https:" || endpoint.hostname !== "im-the-ceo-mcp.imtheceomcp.workers.dev" || endpoint.pathname !== "/mcp") throw new Error("MCP endpoint does not match the approved HTTPS service.");
  const target = new URL(path, endpoint.origin);
  if (target.origin !== endpoint.origin || !target.pathname.startsWith("/v1/reports/")) throw new Error("Report endpoint is not allowed.");
  const response = await fetch(target, { method: "GET", headers: { authorization: `Bearer ${mcpToken}`, accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Report request failed (HTTP ${response.status}).`);
  if (!(response.headers.get("content-type") || "").includes("application/json")) throw new Error("MCP returned an unsupported report format.");
  const report = await response.json() as { status?: string; reviews?: Array<{ decision?: string; reviewer_role?: string }> };
  if (report.status === "approved") {
    const approvedRoles = new Set((Array.isArray(report.reviews) ? report.reviews : []).filter(review => review.decision === "approved").map(review => review.reviewer_role));
    if (!approvedRoles.has("general_manager") || !approvedRoles.has("work_quality_checker")) throw new Error("Report approval integrity check failed.");
  }
  return report;
}

export const html = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#17191d\"><title>CEO Command · Executive Center</title><meta name=\"description\" content=\"Private executive workspace for reviewing verified organizational information, reports, governance, email-handling policies, and CEO-private records.\"><meta property=\"og:title\" content=\"CEO Command · Executive Center\"><meta property=\"og:description\" content=\"Private executive workspace for reviewing verified organizational information, reports, governance, email-handling policies, and CEO-private records.\">\n<style>\n:root{color-scheme:dark;--bg:#17191d;--panel:#202329;--panel2:#262a31;--line:#343941;--muted:#a5abb4;--text:#f4f5f6;--orange:#ff6b1a;--green:#38c78b;--amber:#f5b544;--blue:#8bb8e8}\n*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:13px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}\nbutton,input,textarea{font:inherit}button{cursor:pointer}\n.shell{min-height:100vh;display:flex}.sidebar{width:248px;flex:0 0 248px;background:#141416;border-right:1px solid var(--line);padding:14px 10px;display:flex;flex-direction:column;position:sticky;top:0;height:100vh}.brand{display:flex;align-items:center;gap:10px;padding:5px 8px 14px;font-weight:850;letter-spacing:.06em}.brandmark{width:30px;height:30px;border-radius:9px;background:var(--orange);display:grid;place-items:center;color:#fff;font-size:16px}.brand small{display:block;color:var(--muted);font-size:9px;letter-spacing:.13em;margin-top:3px}.connection{border:1px solid #5a2a14;background:#241810;color:#ff9a5a;border-radius:8px;padding:7px 8px;font-size:10px;font-weight:800;margin:0 3px 12px}.nav{overflow:auto;display:grid;gap:2px}.nav button{display:flex;align-items:center;gap:9px;text-align:left;border:0;background:transparent;color:#b8b8be;border-radius:8px;padding:8px;font-size:12px}.nav button:hover{background:#202024}.nav button.active{background:#2a211e;color:#fff;box-shadow:inset 0 0 0 1px #3a2a20;font-weight:800}.nav .num{font-size:10px;color:#767981;width:17px}.sidebar-bottom{margin-top:auto;color:#737780;font-size:10px;padding:10px 7px}.main{min-width:0;flex:1}.topbar{height:60px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 24px;position:sticky;top:0;background:#17191df2;backdrop-filter:blur(14px);z-index:4}.topbar .right{display:flex;align-items:center;gap:10px}.status{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:11px}.brandmark{display:grid;place-items:center;width:34px;height:34px;color:#f3f4f6;background:#292d34;border:1px solid #3c4149;border-radius:10px}.brandmark svg{width:28px;height:28px}.panel,.btn,.nav button{transition:background .18s ease,border-color .18s ease,transform .18s ease}.btn:hover{transform:translateY(-1px)}.dot.good{box-shadow:0 0 0 4px #2d9b6b20;animation:statusPulse 2.4s ease-in-out infinite}.skeleton{min-height:84px;position:relative;overflow:hidden;background:linear-gradient(90deg,#22262c 25%,#30353d 45%,#22262c 65%);background-size:220% 100%;animation:shimmer 1.5s ease-in-out infinite}.metric-card{min-height:82px}.metric-card:hover{border-color:#8c5b3c;transform:translateY(-2px)}@keyframes shimmer{to{background-position:-220% 0}}@keyframes statusPulse{50%{box-shadow:0 0 0 7px #2d9b6b08}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}.dot{width:7px;height:7px;border-radius:50%;background:var(--amber)}.dot.good{background:var(--green)}.content{max-width:1500px;margin:auto;padding:24px}.heading{display:flex;justify-content:space-between;align-items:end;gap:12px;margin-bottom:18px}.eyebrow{color:var(--orange);font-size:10px;letter-spacing:.15em;font-weight:800}.heading h1{font-size:clamp(19px,2.5vw,25px);margin:3px 0;font-weight:850;letter-spacing:-.03em}.sub{color:var(--muted);font-size:11px}.btn{background:var(--orange);border:0;border-radius:8px;color:#fff;padding:8px 12px;font-weight:800;font-size:11px}.btn.secondary{background:var(--panel2);border:1px solid var(--line);color:var(--text)}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.panel{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}.metric{font-size:24px;font-weight:850;margin-top:5px}.label{font-size:10px;color:var(--muted);font-weight:800;letter-spacing:.06em;text-transform:uppercase}.section{margin-top:16px}.section-title{font-size:14px;font-weight:800;margin:0 0 9px}.notice{border:1px solid #79512e;background:#33271d;color:#f2c49c;padding:11px 13px;border-radius:10px;margin-bottom:14px;font-size:11px}.cols{display:grid;grid-template-columns:1.2fr .8fr;gap:12px}.data{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;color:#d8dce2;max-height:65vh;overflow:auto}.empty{padding:24px;text-align:center;color:var(--muted)}.error{color:#ffad91}.item{border-bottom:1px solid var(--line);padding:9px 0}.item:last-child{border-bottom:0}.item-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;font-size:12px}.item-head strong{font-weight:750}.item-state{font-size:9px;color:#f3b17e;text-transform:uppercase;letter-spacing:.06em}.item-detail{font-size:11px;color:#d3d7dd;white-space:pre-wrap;overflow-wrap:anywhere;margin-top:6px;max-width:100ch}.item-meta{font-size:9px;color:var(--muted);margin-top:6px}.mobile-menu{display:none}.module-note{color:var(--muted);margin-bottom:12px;font-size:11px}.footer{padding:16px 24px;color:#767b83;border-top:1px solid var(--line);font-size:10px}.doc-toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.doc-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}.doc-row:last-child{border-bottom:0}.doc-title{font-weight:750;font-size:12px}.doc-meta{color:var(--muted);font-size:10px;margin-top:4px}.doc-actions{display:flex;gap:6px;flex-wrap:wrap}.doc-actions button{font-size:10px;padding:7px 9px}.doc-tag{display:inline-flex;border:1px solid #315c49;color:#8fe0b8;background:#182820;border-radius:99px;padding:2px 7px;font-size:9px;margin-left:6px}.doc-empty{padding:28px;text-align:center;color:var(--muted)}label{display:flex;flex-direction:column;gap:5px;color:var(--muted);font-size:11px;font-weight:700;margin-bottom:8px}label:has(input[type=checkbox]){flex-direction:row;align-items:center;gap:8px;color:var(--text);font-weight:500}select,input:not([type=checkbox]),textarea{width:100%;background:#17191d;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:inherit}select:focus,input:focus,textarea:focus{outline:1px solid var(--orange);border-color:var(--orange)}input[type=checkbox]{accent-color:var(--orange);width:15px;height:15px;flex:0 0 auto}.btn:disabled{opacity:.45;cursor:not-allowed;transform:none}.btn.primary{background:var(--orange)}.toast{position:fixed;right:20px;bottom:20px;max-width:420px;background:#33271d;border:1px solid #79512e;color:#ffd4b5;padding:11px 14px;border-radius:10px;font-size:12px;z-index:50;box-shadow:0 12px 32px #00000080}@media print{body{background:#fff!important;color:#111!important}.sidebar,.topbar,.mobile-nav,.footer,.doc-toolbar,.doc-actions{display:none!important}.main,.content{display:block!important;padding:0!important;max-width:none!important}.panel,.item{background:#fff!important;color:#111!important;border-color:#ddd!important;break-inside:avoid}.sub,.label,.item-meta{color:#555!important}}\n@media(max-width:960px){.sidebar{width:210px;flex-basis:210px}.content{padding:18px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:680px){.shell{display:block}.sidebar{display:none}.topbar{height:54px;padding:0 12px}.mobile-menu{display:block;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:7px}.content{padding:14px}.heading{align-items:start;flex-direction:column}.cols{grid-template-columns:1fr}.grid{gap:8px}.panel{padding:11px}.metric{font-size:20px}.mobile-nav{display:none;gap:5px;overflow:auto;padding:8px 10px;border-bottom:1px solid var(--line)}.mobile-nav.open{display:flex}.mobile-nav button{white-space:nowrap;background:var(--panel2);border:1px solid var(--line);border-radius:7px;padding:7px 9px;color:var(--muted);font-size:10px}.mobile-nav button.active{color:#fff;border-color:var(--orange)}}\n</style></head><body><div class=\"shell\"><aside class=\"sidebar\"><div class=\"brand\"><span class=\"brandmark\"><svg viewBox=\"0 0 40 40\" role=\"img\" aria-label=\"CEO Command\"><path d=\"M20 2 37 12v16L20 38 3 28V12L20 2Z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M20 9 30 15v10l-10 6-10-6V15l10-6Z\" fill=\"none\" stroke=\"#f28a42\" stroke-width=\"2.4\"/><path d=\"M20 15v10m-5-5h10\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg></span><div>CEO COMMAND<small>EXECUTIVE CENTER</small></div></div><div class=\"connection\" id=\"sideStatus\">CONNECTING TO EXECUTIVE SERVICES</div><nav class=\"nav\" id=\"nav\"></nav><div class=\"sidebar-bottom\">Private executive workspace<br>Secure access · Private workspace</div></aside><div class=\"main\"><header class=\"topbar\"><button class=\"mobile-menu\" id=\"mobileToggle\">☰ Navigation</button><div class=\"status\"><i class=\"dot\" id=\"dot\"></i><span id=\"connection\">Checking services…</span></div><div class=\"right\"><button class=\"btn secondary\" id=\"refresh\">↻ Refresh</button></div></header><nav class=\"mobile-nav\" id=\"mobileNav\"></nav><main class=\"content\" id=\"view\"><div class=\"empty\">Loading dashboard…</div></main><footer class=\"footer\">Private executive workspace · Verified information only</footer></div></div>\n<script>\nconst modules=[\n{id:\"overview\",label:\"Overview\",name:\"Executive Command Center\",uri:\"mcp://ceo/dashboard\",desc:\"Executive summary, priorities, compliance and organizational health.\"},\n{id:\"inbox\",label:\"Executive Inbox\",name:\"Executive Inbox\",dataKey:\"inbox\",desc:\"Executive-level notifications and inbox projection from the CEO workspace.\"},\n{id:\"email-review\",label:\"Email Review\",name:\"Email Intake & Response Drafts\",desc:\"Review inbound email cases, department routing, attachments, branded HTML response drafts and PDFs.\"},\n{id:\"departments\",label:\"Departments\",name:\"Departments & Organization\",uri:\"mcp://organization/departments\",desc:\"CEO-only department directory from the authoritative organization record.\"},\n{id:\"email-handling\",label:\"Email Handling\",name:\"IM THE CEO Email Handling\",desc:\"Independent policy centre for sales, stakeholder communication, inbound triage, SLAs and employment verification.\"},\n{id:\"documents\",label:\"Documents\",name:\"Reports & Documents\",uri:\"mcp://reports/approved\",desc:\"Browse approved reports and download a clean copy for sharing or presentation.\"},\n{id:\"reports\",label:\"Reports & Intelligence\",name:\"Reports & Intelligence\",uris:[\"mcp://reports/approved\",\"mcp://reports/pending\"],desc:\"Formal reporting standards and CEO report schema. Report content is not certified without version-bound GM and WQC evidence.\"},\n{id:\"decisions\",label:\"Decisions\",name:\"Decisions\",dataKey:\"decisions\",desc:\"Decision register and decision lifecycle API are not yet exposed.\"},\n{id:\"approvals\",label:\"Approvals\",name:\"Approvals\",uri:\"mcp://reports/pending\",desc:\"Approval authority matrix. Actual request queue/action API is not yet exposed.\"},\n{id:\"strategy\",label:\"Strategy & Goals\",name:\"Strategy & Goals\",dataKey:\"goals\",desc:\"Strategic goals and OKRs require a dedicated MCP resource/API.\"},\n{id:\"projects\",label:\"Projects & Initiatives\",name:\"Projects & Initiatives\",dataKey:\"projects\",desc:\"Project portfolio and lifecycle API is not yet exposed.\"},\n{id:\"risks\",label:\"Risks & Issues\",name:\"Risks, Issues & Incidents\",dataKey:\"risks\",desc:\"Risk register and incident APIs are not yet exposed.\"},\n{id:\"ai\",label:\"CEO AI / Command\",name:\"CEO AI / Command\",desc:\"Tool discovery is available; a CEO conversational/command tool is not yet connected.\"},\n{id:\"diole\",label:\"Organizational Learning\",name:\"Organizational Learning · DIOLE\",uri:\"mcp://learning/approved\",desc:\"Approved organizational lessons only.\"},\n{id:\"directives\",label:\"Directives\",name:\"Directives & Executive Actions\",uri:\"mcp://directives/recent\",desc:\"Read-only executive directive register. Issuing or changing directives remains disabled.\"},\n{id:\"audit\",label:\"Audit & Governance\",name:\"Audit & Governance\",uri:\"mcp://audit/recent\",desc:\"Append-only executive audit history.\"},\n{id:\"notifications\",label:\"Notifications\",name:\"Notifications & Follow-up\",dataKey:\"notifications\",desc:\"Current dashboard data may include compliance items. Notification preferences and follow-up API are not yet exposed.\"},\n{id:\"memory\",label:\"CEO Private Memory\",name:\"CEO Private Memory\",uri:\"mcp://ceo/private-memory\",desc:\"CEO-only private records. Never included in department or general dashboard projections.\"},\n{id:\"agenda\",label:\"Agenda & Calendar\",name:\"Agenda & Calendar\",dataKey:\"agenda\",desc:\"Compliance calendar resource; personal agenda integration is not yet connected.\"},\n{id:\"settings\",label:\"Settings & Security\",name:\"Settings & Security\",desc:\"Connection diagnostics, branding and tool registry. Security configuration is managed outside the dashboard.\"}\n];\nlet current=\"overview\", busy=false;\nconst $=id=>document.getElementById(id);\nconst esc=v=>String(v??\"\").replace(/[&<>\"]/g,c=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\"}[c]));\nfunction renderNav(){const draw=container=>$(container).innerHTML=modules.map((m,i)=>'<button data-id=\"'+m.id+'\" class=\"'+(m.id===current?'active':'')+'\"><span class=\"num\">'+String(i+1).padStart(2,\"0\")+'</span>'+esc(m.label)+'</button>').join(\"\");draw(\"nav\");draw(\"mobileNav\");document.querySelectorAll(\"[data-id]\").forEach(b=>b.onclick=()=>select(b.dataset.id));}\nfunction select(id){current=id;renderNav();loadPage();}\nconst apiCache=new Map(),apiPending=new Map();\nasync function api(path,opts={}){const force=Boolean(opts.force),noCache=Boolean(opts.noCache);if(force||noCache)apiCache.delete(path);const cached=apiCache.get(path);if(!noCache&&cached&&cached.expires>Date.now())return cached.value;if(apiPending.has(path))return apiPending.get(path);const task=(async()=>{const r=await fetch(path,{cache:noCache||force?\"no-store\":\"default\",headers:{accept:\"application/json\",...(opts.headers||{})}});if(r.status===304&&cached)return cached.value;const d=await r.json();if(!r.ok)throw new Error(d.error||(\"API error \"+r.status));if(!noCache){apiCache.set(path,{value:d,expires:Date.now()+5000});if(apiCache.size>80)apiCache.delete(apiCache.keys().next().value);}return d;})();apiPending.set(path,task);try{return await task;}finally{apiPending.delete(path);}}\nasync function postPolicy(path,payload){const r=await fetch(path,{method:\"POST\",cache:\"no-store\",headers:{\"content-type\":\"application/json\",\"accept\":\"application/json\"},body:JSON.stringify(payload)});const data=await r.json();if(!r.ok)throw new Error(data.error||(\"Policy API error \"+r.status));return data;}\nasync function runEmailAssessment(){const out=$(\"eh-assessment-result\");if(!out)return;out.textContent=\"Assessing…\";try{const result=await postPolicy(\"/api/email-policy/assess-inbound\",{department:$(\"eh-department\").value,priority:$(\"eh-priority\").value,legalThreat:$(\"eh-legal\").checked,regulatoryConcern:$(\"eh-regulatory\").checked,privacyRisk:$(\"eh-privacy\").checked,reputationalRisk:$(\"eh-reputation\").checked,executiveInvolvement:$(\"eh-executive\").checked,fraudIndicator:$(\"eh-fraud\").checked,authenticityConcern:$(\"eh-authenticity\").checked});out.textContent=JSON.stringify(result,null,2);}catch(error){out.textContent=error instanceof Error?error.message:\"Assessment failed.\";}}\nasync function runEmploymentAssessment(){const out=$(\"ev-assessment-result\");if(!out)return;const requestedFields=[];if($(\"ev-name\").checked)requestedFields.push(\"employee_name\");if($(\"ev-start\").checked)requestedFields.push(\"employment_start_date\");if($(\"ev-status\").checked)requestedFields.push(\"employment_status\");if($(\"ev-salary\").checked)requestedFields.push(\"salary\");out.textContent=\"Evaluating policy controls…\";try{const result=await postPolicy(\"/api/email-policy/evaluate\",{requesterIdentityVerified:$(\"ev-requester\").checked,purposeVerified:$(\"ev-purpose\").checked,employeeConsentValid:$(\"ev-consent\").checked,legallyRequired:$(\"ev-legal\").checked,authenticity:$(\"ev-auth\").value,integrity:$(\"ev-integrity\").value,requestedFields});out.textContent=JSON.stringify(result,null,2);}catch(error){out.textContent=error instanceof Error?error.message:\"Evaluation failed.\";}}\nasync function openEmailReviewCase(id){\n  const out=$(\"view\");out.innerHTML='<div class=\"empty\">Loading email case…</div>';\n  try{\n    const result=await api(\"/api/email-review/cases/\"+encodeURIComponent(id),{force:true,noCache:true});\n    const c=result.case||{}, attachments=c.attachments||[];\n    const attachmentRows=attachments.length?attachments.map((a,index)=>'<li>'+esc(a.filename)+' · '+esc(a.content_type)+' · '+esc(a.size)+' bytes — <a href=\"/api/email-review/cases/'+encodeURIComponent(c.id)+'/attachments/'+index+'\">Download attachment</a></li>').join(''):'<li>No attachments received.</li>';\n    const htmlPreview=c.draftHtml?'<iframe title=\"HTML email response preview\" sandbox=\"\" style=\"width:100%;height:520px;background:#fff;border:1px solid #343941;border-radius:8px\" srcdoc=\"'+esc(c.draftHtml)+'\"></iframe>':'<div class=\"empty\">Generate a response draft to preview its HTML email.</div>';\n    out.innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">CEO EMAIL HANDLER · CASE REVIEW</div><h1>'+esc(c.subject||\"Email case\")+'</h1><div class=\"sub\">Ticket '+esc(c.ticketNumber||c.id)+' · '+esc(c.category)+' · '+esc((c.departments||[]).join(\", \"))+' · '+esc(c.priority)+' priority</div></div><button class=\"btn secondary\" data-action=\"email-review-back\">Back to queue</button></div>'+\n      '<div class=\"notice\"><strong>Classification: '+esc(c.category)+'</strong> · Rule-based routing v1 · '+esc(c.status)+'. '+(c.databaseReady===false?'Case is safely queued; database persistence is awaiting the dedicated Turso token.':'Case database is connected.')+' Acknowledgement: '+esc(c.acknowledgementStatus||'pending outbox')+'. Internal BCC: rjelvan@zohomail.com (blind copy only; delivery is not active until a CEO-owned sender is configured). AI evaluation is disabled. All replies remain drafts and cannot be sent automatically.</div>'+\n      '<div class=\"grid\"><div class=\"panel\"><div class=\"label\">Case status</div><div class=\"metric\">'+esc(c.status)+'</div></div><div class=\"panel\"><div class=\"label\">Department routing</div><div class=\"metric\">'+esc((c.departments||[]).length)+'</div><div class=\"sub\">'+esc((c.departments||[]).join(\", \"))+'</div></div><div class=\"panel\"><div class=\"label\">Attachments</div><div class=\"metric\">'+esc(attachments.length)+'</div></div><div class=\"panel\"><div class=\"label\">AI status</div><div class=\"metric\">'+esc(c.aiStatus||\"Not enabled\")+'</div></div></div>'+\n      '<section class=\"section\"><h2 class=\"section-title\">Original inquiry</h2><div class=\"panel\"><div class=\"label\">Message text</div><div class=\"item-detail\" style=\"white-space:pre-wrap\">'+esc(c.bodyPreview||\"No readable text was extracted.\")+'</div><div class=\"label\" style=\"margin-top:16px\">Received attachments</div><ul>'+attachmentRows+'</ul></div></section>'+\n      '<section class=\"section\"><h2 class=\"section-title\">Standardized response draft</h2><div class=\"panel\"><label>Greeting name</label><input id=\"email-greeting\" placeholder=\"Customer\"><label>Inquiry summary</label><textarea id=\"email-summary\" rows=\"2\" placeholder=\"Summarize the request and evidence\"></textarea><label>Response</label><textarea id=\"email-response\" rows=\"4\" placeholder=\"Write the department response\"></textarea><label>Required actions / documents</label><textarea id=\"email-required-actions\" rows=\"2\" placeholder=\"List any documents or actions required\"></textarea><label>Next steps</label><textarea id=\"email-next-steps\" rows=\"2\" placeholder=\"Explain the next steps\"></textarea><label>Expected update</label><input id=\"email-expected-update\" placeholder=\"The department will confirm the expected update.\"><div class=\"doc-toolbar\"><button class=\"btn\" data-action=\"email-create-standard-draft\" data-case-id=\"'+esc(c.id)+'\" '+(c.databaseReady===false?'disabled':'')+'>Generate aligned response</button><button class=\"btn secondary\" data-action=\"email-create-pdf\" data-case-id=\"'+esc(c.id)+'\" '+(c.databaseReady===false||!c.draftHash?'disabled':'')+'>Create PDF draft</button></div><div class=\"sub\">Draft hash: '+esc(c.draftHash||\"not created\")+' · Approval and sending are disabled until GM/WQC execution and email-provider controls are verified.</div></div></section>'+\n      '<section class=\"section\"><h2 class=\"section-title\">HTML email preview</h2><div class=\"panel\">'+htmlPreview+'</div></section>'+\n      '<section class=\"section\"><h2 class=\"section-title\">Plain-text response</h2><div class=\"panel\"><pre class=\"data\">'+esc(c.draft||\"No response draft created yet.\")+'</pre></div></section>';\n  }catch(error){out.innerHTML='<div class=\"notice error\">'+esc(error instanceof Error?error.message:\"Unable to load this case.\")+'</div><button class=\"btn secondary\" data-action=\"email-review-back\">Back to queue</button>';}\n}\nasync function handleEmailReviewAction(target){\n  const id=target.dataset.caseId,action=target.dataset.action;\n  try{\n    if(action===\"email-case-open\"){await openEmailReviewCase(id);return;}\n    if(action===\"email-review-back\"){await loadPage(true);return;}\n    if(action===\"email-create-standard-draft\"){\n      await postPolicy(\"/api/email-review/cases/\"+encodeURIComponent(id)+\"/response-draft\",{\n        greeting:$(\"email-greeting\").value,summary:$(\"email-summary\").value,response:$(\"email-response\").value,\n        required_actions:$(\"email-required-actions\").value,next_steps:$(\"email-next-steps\").value,\n        expected_update:$(\"email-expected-update\").value\n      });\n      await openEmailReviewCase(id);return;\n    }\n    if(action===\"email-create-pdf\"){\n      await postPolicy(\"/api/email-review/cases/\"+encodeURIComponent(id)+\"/pdf-draft\",{});\n      window.open(\"/api/email-review/cases/\"+encodeURIComponent(id)+\"/response-pdf\",\"_blank\",\"noopener\");\n      await openEmailReviewCase(id);return;\n    }\n  }catch(error){showToast(error instanceof Error?error.message:\"Email review action failed.\");}\n}function showToast(msg){let el=document.getElementById(\"toast\");if(!el){el=document.createElement(\"div\");el.id=\"toast\";el.className=\"toast\";el.setAttribute(\"role\",\"alert\");document.body.appendChild(el);}el.textContent=msg;clearTimeout(el.__t);el.__t=setTimeout(()=>el.remove(),5000);}\nfunction showConnection(ok,label){$(\"connection\").textContent=label;$(\"sideStatus\").textContent=ok?\"ALL SERVICES CONNECTED\":\"SERVICE UNAVAILABLE\";$(\"dot\").className=\"dot \"+(ok?\"good\":\"\");}\nfunction pretty(data){return JSON.stringify(data,null,2);}async function downloadReport(index,format){const meta=(window.__docReports||[])[index];if(!meta||!meta.id)return;let r;try{const detail=await api(\"/api/report?id=\"+encodeURIComponent(meta.id),{force:true,noCache:true});r=detail.report;}catch{showToast(\"The approved report could not be loaded. Please try again.\");return;}if(!r||r.status!==\"approved\"){showToast(\"Only reports with completed GM and WQC approval can be exported.\");return;}const title=String(r.report_type||r.title||r.id||\"Executive Report\");const body=String(r.content||\"\");const reportMeta=[r.department,r.period,r.approved_at||r.created_at].filter(Boolean).join(\" · \");const safe=v=>String(v).replace(/[&<>\"]/g,c=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\"}[c]));const paragraphs=body.split(/\\r?\\n/).map(line=>\"<p>\"+safe(line)+\"</p>\").join(\"\");const doc='<!doctype html><html><head><meta charset=\"utf-8\"><title>'+safe(title)+'</title><style>body{font-family:Arial,sans-serif;color:#202329;line-height:1.55;margin:48px}h1{font-size:24px;border-bottom:2px solid #ff6b1a;padding-bottom:12px}small{color:#666}p{white-space:pre-wrap}</style></head><body><h1>'+safe(title)+'</h1><small>'+safe(reportMeta)+'</small>'+paragraphs+'<hr><small>Prepared from an approved executive report.</small></body></html>';if(format===\"pdf\"){const w=window.open(\"\",\"_blank\");if(!w)return;w.document.open();w.document.write(doc);w.document.close();w.onload=()=>w.print();return;}const mime=format===\"word\"?\"application/msword\":\"text/html\";const ext=format===\"word\"?\".doc\":\".html\";const blob=new Blob([doc],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement(\"a\");const stem=title.replace(/[^a-z0-9-_]+/gi,\"-\").replace(/^-|-$/g,\"\").slice(0,70)||\"executive-report\";a.href=url;a.download=stem+ext;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}\nfunction panel(title,data){return '<section class=\"section\"><h2 class=\"section-title\">'+esc(title)+'</h2><div class=\"panel\"><pre class=\"data\">'+esc(pretty(data))+'</pre></div></section>';}\nfunction records(title,rows){if(!Array.isArray(rows)||!rows.length)return '<section class=\"section\"><h2 class=\"section-title\">'+esc(title)+'</h2><div class=\"panel empty\">There are no records to show.</div></section>';return '<section class=\"section\"><h2 class=\"section-title\">'+esc(title)+' <span class=\"sub\">('+rows.length+')</span></h2><div class=\"panel\">'+rows.map(r=>{const heading=r.title||r.subject||r.report_type||r.lesson||r.action||r.id||\"Record\";const detail=r.description||r.content||r.rationale||r.lesson||r.outcome||\"\";const meta=[r.status,r.priority,r.severity,r.department,r.created_at||r.approved_at||r.reviewed_at].filter(Boolean).join(\" · \");return '<article class=\"item\"><div class=\"item-head\"><strong>'+esc(heading)+'</strong>'+(r.status?'<span class=\"item-state\">'+esc(r.status)+'</span>':'')+'</div>'+(detail?'<div class=\"item-detail\">'+esc(detail)+'</div>':'')+(meta?'<div class=\"item-meta\">'+esc(meta)+'</div>':'')+'</article>';}).join(\"\")+'</div></section>';}\nlet loadGeneration=0;\nasync function loadPage(force=false){const generation=++loadGeneration;const m=modules.find(x=>x.id===current);$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">EXECUTIVE CENTER</div><h1>'+esc(m.name)+'</h1><div class=\"sub\">'+esc(m.desc)+'</div></div></div><div class=\"grid\"><div class=\"panel skeleton\"></div><div class=\"panel skeleton\"></div><div class=\"panel skeleton\"></div></div>';try{\nlet content=\"\";\nif(current===\"overview\"||m.dataKey){const response=await api(\"/api/overview\",{force});const d=response.dashboard||{},data=d.data||{};showConnection(true,\"Executive services connected\");if(current===\"overview\"){const cards=[[\"Approved reports\",d.counts?.reports??0],[\"Inbox items\",d.counts?.inbox??0],[\"Open risks\",d.counts?.risks??0],[\"Unread alerts\",d.counts?.notifications??0],[\"Active projects\",d.counts?.projects??0],[\"Strategic goals\",d.counts?.goals??0]];content='<div class=\"grid\">'+cards.map(([k,v])=>'<div class=\"panel metric-card\"><div class=\"label\">'+esc(k)+'</div><div class=\"metric\">'+esc(v)+'</div></div>').join(\"\")+'</div><div class=\"notice\">Reports are shown as approved only when GM and WQC have approved the same immutable version and content hash. Information is securely maintained in the executive workspace.</div>'+records(\"Approved reports\",data.reports)+records(\"Executive inbox\",data.inbox)+records(\"Decisions\",data.decisions)+records(\"Projects\",data.projects)+records(\"Risks\",data.risks)+records(\"Unread notifications\",data.notifications)+records(\"Agenda\",data.agenda)+'<div class=\"sub\">Last updated: '+esc(d.generated_at||\"not supplied\")+'</div>';}else{const rows=data[m.dataKey]||[];content=records(m.name,rows)+'<div class=\"sub\">'+esc(rows.length)+' records in this current executive projection. Only current verified information is shown.</div>';}}\nelse if(current===\"ai\"){showConnection(true,\"Executive services connected\");content='<div class=\"panel\"><div class=\"label\">Executive assistant</div><div class=\"item-detail\">Assistance is available for approved information and tasks. Sensitive decisions and actions remain under your control.</div></div><div class=\"notice\">Private system settings and operating instructions are not displayed here.</div>';}\nelse if(current===\"documents\"){const response=await api(\"/api/resource?uri=\"+encodeURIComponent(\"mcp://reports/approved\"),{force});showConnection(true,\"Approved reports updated\");const rows=response.resource?.[0]?.data||[];window.__docReports=rows;content='<div class=\"panel\"><div class=\"label\">Document workspace</div><div class=\"item-detail\">Choose an approved report, then download a clean PDF, Word document, or PowerPoint presentation. Only reports that have passed the required review are listed here.</div><div class=\"doc-toolbar\"><button class=\"btn secondary\" data-action=\"print-page\">Print / Save as PDF</button></div></div><section class=\"section\"><h2 class=\"section-title\">Approved reports <span class=\"sub\">('+rows.length+')</span></h2><div class=\"panel\">'+(rows.length?rows.map((r,i)=>{const title=r.title||r.subject||r.report_type||r.id||(\"Executive Report \"+(i+1));const meta=[r.department,r.period,r.approved_at||r.created_at].filter(Boolean).join(\" · \");return '<article class=\"doc-row\"><div><div class=\"doc-title\">'+esc(title)+'<span class=\"doc-tag\">Approved</span></div><div class=\"doc-meta\">'+esc(meta||\"Reviewed report\")+'</div></div><div class=\"doc-actions\"><button class=\"btn secondary\" data-action=\"download-report\" data-index=\"'+i+'\" data-format=\"pdf\">PDF</button><button class=\"btn secondary\" data-action=\"download-report\" data-index=\"'+i+'\" data-format=\"word\">Word</button><button class=\"btn secondary\" data-action=\"download-report\" data-index=\"'+i+'\" data-format=\"slides\">Slides (HTML)</button></div></article>'}).join(\"\"):'<div class=\"doc-empty\">No approved reports are available yet.</div>')+'</div></section><div class=\"sub\">Downloads are generated from approved report content. Pending or unreviewed reports are not included.</div>';}\nelse if(current===\"reports\"){const [approved,pending]=await Promise.all([api(\"/api/resource?uri=\"+encodeURIComponent(\"mcp://reports/approved\"),{force}),api(\"/api/resource?uri=\"+encodeURIComponent(\"mcp://reports/pending\"),{force})]);showConnection(true,\"Reports updated\");content=records(\"Approved reports\",approved.resource?.[0]?.data||[])+records(\"Awaiting GM + WQC review\",pending.resource?.[0]?.data||[]);}\nelse if(current===\"approvals\"){const pending=await api(\"/api/resource?uri=\"+encodeURIComponent(\"mcp://reports/pending\"),{force});showConnection(true,\"Review status updated\");content=records(\"Reports requiring independent review\",pending.resource?.[0]?.data||[]);}\nelse if(current===\"memory\"||current===\"diole\"||current===\"audit\"){const response=await api(\"/api/resource?uri=\"+encodeURIComponent(m.uri),{force,noCache:current===\"memory\"});showConnection(true,current===\"memory\"?\"CEO private memory\":\"Information updated\");content=records(m.name,response.resource?.[0]?.data||[]);if(current===\"memory\")content+='<div class=\"notice\">This information is shown only in your private CEO workspace and is not shared with department teams.</div>';}\nelse if(current===\"email-review\"){\nconst [queue,playground]=await Promise.all([api(\"/api/email-review/review-queue\",{force:true,noCache:true}),api(\"/api/email-review/ai-playground\",{force:true,noCache:true})]);\nshowConnection(queue.ready!==false,queue.ready===false?\"Inbound received; database processing paused\":\"Email review service connected\");\nconst rows=queue.cases||[];\ncontent='<div class=\"notice\"><strong>Inbound processing.</strong> The dedicated Cloudflare bridge and handler are deployed. The test address is not live until jelvan.space is moved into this CEO account and the exact Email Routing rule is attached. Case persistence and queue processing remain paused until the database-scoped Turso token is installed and readiness passes. Department-specific acknowledgements are prepared in the CEO database outbox; outbound delivery and the internal BCC copy remain disabled until a CEO-owned sender is verified. rjelvan@zohomail.com is BCC-only and is never the visible To/Cc or reply address. AI evaluation and GM/WQC execution remain separately gated.</div>'+\n'<div class=\"grid\"><div class=\"panel\"><div class=\"label\">Cases in review</div><div class=\"metric\">'+esc(rows.length)+'</div></div><div class=\"panel\"><div class=\"label\">AI evaluation</div><div class=\"metric\">'+(playground.configured?'Available':'Disabled')+'</div><div class=\"sub\">'+esc(playground.model||'Model not set')+'</div></div><div class=\"panel\"><div class=\"label\">Agent governance</div><div class=\"metric\">Pending</div><div class=\"sub\">GM + WQC execution is not enabled</div></div><div class=\"panel\"><div class=\"label\">Outbound response</div><div class=\"metric\">Draft only</div><div class=\"sub\">No provider or delivery is enabled</div></div></div>'+\n'<section class=\"section\"><h2 class=\"section-title\">Pending email decisions</h2><div class=\"panel\">'+(rows.length?rows.map(r=>'<article class=\"item\"><div class=\"item-head\"><strong>'+esc(r.subject||'(No subject)')+'</strong><span class=\"item-state\">'+esc(r.status)+'</span></div><div class=\"item-detail\">'+'Case '+esc(r.ticketNumber||\"Pending\")+' · Acknowledgement '+esc(r.acknowledgementStatus||\"not queued\")+'<br>Restricted contact → CEO intake<br>'+esc(r.category)+' · '+esc(r.priority)+' priority · '+esc(r.aiRisk||'AI disabled')+'</div><div class=\"item-meta\">'+esc(r.receivedAt)+' · '+esc((r.departments||[]).join(', '))+'</div><button class=\"btn secondary\" data-action=\"email-case-open\" data-case-id=\"'+esc(r.id)+'\">Review case</button></article>').join(''):'<div class=\"empty\">No email cases are waiting for a decision.</div>')+'</div></section>'+\n'<section class=\"section\"><h2 class=\"section-title\">AI Playground guardrails</h2><div class=\"panel\">'+(playground.guardrails||[]).map(x=>'<div class=\"item-detail\">• '+esc(x)+'</div>').join('')+'</div></section>';\n}\nelse if(current===\"email-handling\"){\nconst p=await api(\"/api/email-policy\",{force:true,noCache:true});showConnection(true,\"Local policy loaded · MCP independent\");\nconst aliases=Object.entries(p.departments||{}),slas=Object.entries(p.slaFirstResponseMinutes||{});\ncontent='<div class=\"notice\"><strong>Independent department backend.</strong> This policy centre is owned by the CEO Dashboard Worker. It does not call the CEO MCP, use MCP credentials or share MCP storage. The Email Handling Team is internal only; external communication uses official department aliases.</div>'+\n'<section class=\"section\"><h2 class=\"section-title\">Department identities</h2><div class=\"grid\">'+aliases.map(([key,v])=>'<div class=\"panel\"><div class=\"label\">'+esc(v.name)+'</div><div class=\"metric\">'+esc(v.alias)+'</div><div class=\"sub\">Official external identity</div></div>').join(\"\")+'</div></section>'+\n'<section class=\"section\"><h2 class=\"section-title\">First-response service targets</h2><div class=\"grid\">'+slas.map(([key,value])=>'<div class=\"panel metric-card\"><div class=\"label\">'+esc(key.toUpperCase())+'</div><div class=\"metric\">'+(value<60?esc(value)+\" min\":value===60?\"1 hour\":value===240?\"4 hours\":\"24 hours\")+'</div></div>').join(\"\")+'</div></section>'+\n'<section class=\"section\"><h2 class=\"section-title\">Inbound triage assessment</h2><div class=\"panel\"><div class=\"sub\">Policy-only assessment. It does not ingest an email, create a case or send a response.</div><div class=\"grid\"><label>Department<select id=\"eh-department\"><option value=\"human_resources\">Human Resources</option><option value=\"customer_experience\">Customer Experience</option><option value=\"finance\">Finance</option><option value=\"business_development\">Business Development</option><option value=\"compliance\">Compliance</option><option value=\"operations\">Operations</option><option value=\"executive_office\">Executive Office</option></select></label><label>Priority<select id=\"eh-priority\"><option value=\"critical\">Critical</option><option value=\"high\">High</option><option value=\"medium\" selected>Medium</option><option value=\"low\">Low</option></select></label></div><div class=\"grid\"><label><input type=\"checkbox\" id=\"eh-legal\"> Legal threat</label><label><input type=\"checkbox\" id=\"eh-regulatory\"> Regulatory concern</label><label><input type=\"checkbox\" id=\"eh-privacy\"> Data privacy risk</label><label><input type=\"checkbox\" id=\"eh-reputation\"> Reputational risk</label><label><input type=\"checkbox\" id=\"eh-executive\"> Executive involvement</label><label><input type=\"checkbox\" id=\"eh-fraud\"> Fraud indicator</label><label><input type=\"checkbox\" id=\"eh-authenticity\"> Document authenticity concern</label></div><button class=\"btn primary\" data-action=\"email-assess\">Assess routing and escalation</button><pre id=\"eh-assessment-result\" class=\"notice\" aria-live=\"polite\">Assessment result will appear here.</pre></div></section>'+\n'<section class=\"section\"><h2 class=\"section-title\">Employment verification controls</h2><div class=\"panel\"><div class=\"notice\">Assessment inputs are not proof of identity, consent or legal authority. Actual release remains disabled until independently verified evidence and authenticated HR + Compliance approvals are connected.</div><div class=\"grid\"><label><input type=\"checkbox\" id=\"ev-requester\"> Requester identity independently verified</label><label><input type=\"checkbox\" id=\"ev-purpose\"> Purpose independently verified</label><label><input type=\"checkbox\" id=\"ev-consent\"> Valid employee consent verified</label><label><input type=\"checkbox\" id=\"ev-legal\"> Legal requirement independently validated</label><label>Document authenticity<select id=\"ev-auth\"><option value=\"verified\">Verified</option><option value=\"uncertain\">Uncertain</option><option value=\"failed\">Failed</option></select></label><label>Document integrity<select id=\"ev-integrity\"><option value=\"clear\">Clear</option><option value=\"suspicious\">Suspicious</option><option value=\"failed\">Failed</option></select></label></div><div class=\"grid\"><label><input type=\"checkbox\" id=\"ev-name\" checked> Employee name</label><label><input type=\"checkbox\" id=\"ev-start\" checked> Employment start date</label><label><input type=\"checkbox\" id=\"ev-status\" checked> Employment status</label><label><input type=\"checkbox\" id=\"ev-salary\"> Salary (prohibited)</label></div><button class=\"btn primary\" data-action=\"email-verify\">Evaluate verification controls</button><pre id=\"ev-assessment-result\" class=\"notice\" aria-live=\"polite\">No disclosure decision has been made.</pre></div></section>'+\n'<section class=\"section\"><h2 class=\"section-title\">Sales and communication controls</h2><div class=\"grid\"><div class=\"panel\"><div class=\"label\">Business Development</div><div class=\"item-detail\">Use approved service descriptions, pricing and proposal templates. No unapproved promises, discounts, delivery commitments or client references.</div></div><div class=\"panel\"><div class=\"label\">Human-centered responses</div><div class=\"item-detail\">Acknowledge the actual request, explain what is known, identify the responsible department and give a realistic next update.</div></div><div class=\"panel\"><div class=\"label\">Privacy and disclosure</div><div class=\"item-detail\">Minimum necessary disclosure. Respect opt-outs and channel preferences. Never disclose employee or client confidential information without valid authority.</div></div><div class=\"panel\"><div class=\"label\">Escalation</div><div class=\"item-detail\">Legal, regulatory, privacy, reputational, executive, fraud and document-authenticity concerns require human escalation.</div></div></div></section>'+\n'<div class=\"sub\">Policy version '+esc(p.policyVersion)+' · Source: CEO Dashboard local policy · No mail provider or case database is connected.</div>';\n}\nelse if(current===\"departments\"||current===\"directives\"){const response=await api(\"/api/resource?uri=\"+encodeURIComponent(m.uri),{force});showConnection(true,\"Executive information updated\");content=records(m.name,response.resource?.[0]?.data||[]);if(current===\"directives\")content+='<div class=\"notice\">This view is read-only. Directive creation, dispatch and modification remain disabled until the MCP supplies a fully authorized preview, confirmation, idempotency and audit workflow.</div>'; }\nelse if(current===\"settings\"){const status=await api(\"/api/readiness\",{force,noCache:true});showConnection(Boolean(status.ok),status.ok?\"All services ready\":\"Readiness checks incomplete\");content='<div class=\"grid\"><div class=\"panel\"><div class=\"label\">Dashboard</div><div class=\"metric\">'+(status.ok?'Ready':'Needs attention')+'</div></div><div class=\"panel\"><div class=\"label\">Information service</div><div class=\"metric\">'+(status.ok?'Connected':'Unavailable')+'</div></div></div><div class=\"notice\">'+(status.ok?'All required services responded successfully.':'Some required services are not responding. Please try again later or contact your administrator.')+'</div>';}\nelse{showConnection(true,\"This section is not available yet\");content='<div class=\"notice\">This section is being prepared. It will appear here when it is ready. No sample information or simulated actions are shown.</div>';}\nif(generation!==loadGeneration)return;$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">EXECUTIVE CENTER</div><h1>'+esc(m.name)+'</h1><div class=\"sub\">'+esc(m.desc)+'</div></div><div class=\"sub\">Verified executive information</div></div>'+content;\n}catch(e){if(generation!==loadGeneration)return;showConnection(false,\"Service unavailable\");$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">SERVICE STATUS</div><h1>'+esc(m.name)+'</h1></div><button class=\"btn secondary\" data-action=\"retry\">Retry</button></div><div class=\"panel error\">We could not load this information right now.</div><div class=\"notice\">Your private information has not been replaced with older or sample information. Please try again in a moment.</div>';}}\n$(\"refresh\").onclick=()=>loadPage(true);$(\"mobileToggle\").onclick=()=>{$(\"mobileNav\").classList.toggle(\"open\")};document.addEventListener(\"click\",event=>{const target=event.target.closest(\"[data-action]\");if(!target)return;if([\"email-case-open\",\"email-review-back\",\"email-create-standard-draft\",\"email-create-pdf\"].includes(target.dataset.action)){handleEmailReviewAction(target);return;}if(target.dataset.action===\"retry\"){loadPage(true);return;}if(target.dataset.action===\"email-assess\"){runEmailAssessment();return;}if(target.dataset.action===\"email-verify\"){runEmploymentAssessment();return;}if(target.dataset.action===\"print-page\"){window.print();return;}if(target.dataset.action===\"download-report\"){downloadReport(Number(target.dataset.index),target.dataset.format);return;}});renderNav();loadPage();\n</script></body></html>";



















export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "allow": "GET, POST, OPTIONS" } });
    // Same-origin protection for every state-changing dashboard API request.
    // Cloudflare Access authenticates identity; Origin validation prevents cross-site request forgery.
    if (request.method === "POST" && url.pathname.startsWith("/api/")) {
      if (request.headers.get("origin") !== url.origin) return json({ error: "Cross-origin request blocked." }, 403);
      const declaredLength = Number(request.headers.get("content-length") || 0);
      if (declaredLength > 32768) return json({ error: "Request body too large." }, 413);
      if (await request.clone().arrayBuffer().then(body => body.byteLength) > 32768) return json({ error: "Request body too large." }, 413);
    }
    if (url.pathname === "/healthz" && request.method === "GET") return json({ ok: true, service: "ceo-dashboard-worker" });
    if (url.pathname === "/readyz" && request.method === "GET") {
      try {
        const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
        if (!mcpUrl || !mcpToken) return json({ ok: false, service: "ceo-dashboard-worker", mcp: "credentials_unavailable" }, 503);
        const endpoint = new URL(mcpUrl);
        if (endpoint.protocol !== "https:" || endpoint.hostname !== "im-the-ceo-mcp.imtheceomcp.workers.dev") return json({ ok: false, service: "ceo-dashboard-worker", mcp: "endpoint_not_allowed" }, 503);
        const response = await fetch(new URL("/readyz", endpoint.origin), { headers: { authorization: `Bearer ${mcpToken}` }, signal: AbortSignal.timeout(8000) });
        const state = await response.json() as { ok?: boolean; database?: string };
        return json({ ok: response.ok && state.ok === true, service: "ceo-dashboard-worker", mcp: response.ok ? "ready" : "not_ready", database: state.database || "unavailable" }, response.ok && state.ok ? 200 : 503);
      } catch { return json({ ok: false, service: "ceo-dashboard-worker", mcp: "unavailable" }, 503); }
    }
    if (url.pathname === "/" && request.method === "GET") {
      try {
        await verifyAccess(request, env);
        const nonceBytes = crypto.getRandomValues(new Uint8Array(18));
        const nonce = btoa(String.fromCharCode(...nonceBytes));
        const page = html.replace("<style>", `<style nonce="${nonce}">`).replace("<script>", `<script nonce="${nonce}">`);
        return new Response(page, { headers: {
          "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store",
          "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; frame-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; font-src 'self'`,
          "referrer-policy": "no-referrer", "x-frame-options": "DENY", "x-content-type-options": "nosniff",
          "permissions-policy": "camera=(), microphone=(), geolocation=()", "cross-origin-opener-policy": "same-origin"
        } });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Cloudflare Access authentication is required.";
        return json({ error: message }, message.includes("authentication is required") ? 401 : 403);
      }
    }
    if (url.pathname.startsWith("/api/email-review/")) {
      if (!["GET", "POST"].includes(request.method)) return json({ error: "Method not allowed." }, 405);
      const accessAssertion = request.headers.get("cf-access-jwt-assertion");
      if (!accessAssertion) return json({ error: "Cloudflare Access authentication is required." }, 401);
      try {
        await verifyAccess(request, env);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Access assertion is invalid.";
        return json({ error: message }, message.includes("authentication is required") ? 401 : 403);
      }
      try {
        const proxyToken = await env.EMAIL_REVIEW_PROXY_TOKEN.get().catch(() => "");
        if (!proxyToken || proxyToken.length < 32) return json({ error: "Email review proxy authentication is not configured." }, 503);
        const targetPath = url.pathname.replace(/^\/api\/email-review/, "/api");
        const target = new URL(targetPath + url.search, "https://im-the-ceo-email-handler.imtheceomcp.workers.dev");
        const headers = new Headers({ authorization: "Bearer " + accessAssertion, "x-ceo-email-proxy-token": proxyToken, accept: "application/json" });
        const contentType = request.headers.get("content-type");
        if (contentType) headers.set("content-type", contentType);
        const body = request.method === "GET" ? undefined : await request.arrayBuffer();
        if (body && body.byteLength > 16000) return json({ error: "Request body too large." }, 413);
        const upstream = await fetch(new Request(target, { method: request.method, headers, body, redirect: "error", signal: AbortSignal.timeout(10000) }));
        return new Response(upstream.body, { status: upstream.status, headers: {
          "content-type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
          "cache-control": "private, no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer"
        } });
      } catch {
        return json({ error: "The email review service is temporarily unavailable." }, 502);
      }
    }
    if (url.pathname.startsWith("/api/")) {
      if (!["GET", "POST"].includes(request.method)) return json({ error: "Method not allowed." }, 405);
      try {
        const claims = await verifyAccess(request, env);
        if (url.pathname === "/api/readiness" && request.method === "GET") {
          try {
            const [mcpUrl, mcpToken] = await Promise.all([env.MCP_URL.get(), env.MCP_TOKEN.get()]);
            if (!mcpUrl || !mcpToken) return json({ ok: false, dashboard: "authenticated", mcp: "credentials_unavailable", database: "unknown" }, 503);
            const endpoint = new URL(mcpUrl);
            if (endpoint.protocol !== "https:" || endpoint.hostname !== "im-the-ceo-mcp.imtheceomcp.workers.dev") return json({ ok: false, dashboard: "authenticated", mcp: "endpoint_not_allowed", database: "unknown" }, 503);
            const response = await fetch(new URL("/readyz", endpoint.origin), { headers: { authorization: `Bearer ${mcpToken}` }, signal: AbortSignal.timeout(8000) });
            const state = await response.json() as { ok?: boolean; database?: string };
            return json({ ok: response.ok && state.ok === true, dashboard: "authenticated", mcp: response.ok ? "ready" : "not_ready", database: state.database || "unavailable" }, response.ok && state.ok ? 200 : 503);
          } catch { return json({ ok: false, dashboard: "authenticated", mcp: "unavailable", database: "unknown" }, 503); }
        }
        if (url.pathname === "/api/email-policy" && request.method === "GET") {
          return privateJson({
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
          }, request, 0);
        }
        if (url.pathname === "/api/email-policy/templates" && request.method === "GET") {
          return privateJson({
            policyVersion: EMAIL_HANDLING_POLICY_VERSION,
            templates: COMMUNICATION_TEMPLATES,
            signatureFormat: "[Authorized Employee Name]\\n[Department Name]\\nOperava Global\\n[Official Department Alias]\\nwww.operavaglobal.com",
            confidentialityFooter: "This email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you have received this communication in error, please notify the sender immediately and delete the message. © Operava Global. All Rights Reserved."
          }, request, 0);
        }
        if (url.pathname === "/api/email-policy/assess-inbound" && request.method === "POST") {
          const raw = await request.text();
          if (raw.length > 4096) return json({ error: "Request body too large." }, 413);
          let body: Record<string, unknown>;
          try { body = JSON.parse(raw) as Record<string, unknown>; } catch { return json({ error: "Invalid JSON request." }, 400); }
          const departments = new Set(Object.keys(DEPARTMENT_ALIASES));
          const priorities = new Set(Object.keys(SLA_MINUTES));
          if (typeof body.department !== "string" || !departments.has(body.department) ||
              typeof body.priority !== "string" || !priorities.has(body.priority)) {
            return json({ error: "A recognized department and priority are required." }, 400);
          }
          const riskKeys = ["legalThreat", "regulatoryConcern", "privacyRisk", "reputationalRisk", "executiveInvolvement", "fraudIndicator", "authenticityConcern"];
          if (riskKeys.some(key => body[key] !== undefined && typeof body[key] !== "boolean")) return json({ error: "Risk indicators must be boolean values." }, 400);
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
          return privateJson({ policyVersion: EMAIL_HANDLING_POLICY_VERSION, assessment, source: "CEO_DASHBOARD_LOCAL_POLICY", automatedSend: false }, request, 0);
        }
        if (url.pathname === "/api/email-policy/evaluate" && request.method === "POST") {
          const raw = await request.text();
          if (raw.length > 8192) return json({ error: "Request body too large." }, 413);
          let body: Record<string, unknown>;
          try { body = JSON.parse(raw) as Record<string, unknown>; } catch { return json({ error: "Invalid JSON request." }, 400); }
          const boolKeys = ["requesterIdentityVerified", "purposeVerified", "employeeConsentValid", "legallyRequired"];
          if (boolKeys.some(key => typeof body[key] !== "boolean") ||
              !["verified", "uncertain", "failed"].includes(String(body.authenticity)) ||
              !["clear", "suspicious", "failed"].includes(String(body.integrity)) ||
              !Array.isArray(body.requestedFields) || body.requestedFields.length > 10 ||
              body.requestedFields.some(value => typeof value !== "string" || value.length > 80)) {
            return json({ error: "Invalid employment-verification assessment." }, 400);
          }
          const requestedFields = body.requestedFields as string[];
          const allowedInputFields = new Set<string>([...EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS, ...EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS]);
          if (requestedFields.some(value => !allowedInputFields.has(value))) return json({ error: "Requested field is not recognized by the policy registry." }, 400);
          const decision = evaluateEmploymentVerification({
            requesterIdentityVerified: body.requesterIdentityVerified as boolean,
            purposeVerified: body.purposeVerified as boolean,
            employeeConsentValid: body.employeeConsentValid as boolean,
            legallyRequired: body.legallyRequired as boolean,
            authenticity: body.authenticity as "verified" | "uncertain" | "failed",
            integrity: body.integrity as "clear" | "suspicious" | "failed",
            requestedFields,
            // Approval booleans are deliberately not accepted from the caller.
            // Until authenticated, persisted HR/Compliance approvals exist, disclosure remains on hold.
            hrApproval: false,
            complianceApproval: false
          });
          return privateJson({
            policyVersion: EMAIL_HANDLING_POLICY_VERSION,
            decision,
            approvalEvidence: "NOT_CONNECTED",
            releasePermitted: false,
            message: "This endpoint is a policy assessment aid only. It cannot authorize disclosure or send email."
          }, request, 0);
        }
        if (url.pathname === "/api/overview" && request.method === "GET") {
          const dashboard = await cachedMcp(`${claims.sub}:dashboard`, async () => {
            const result = await mcpRequest(env, "resources/read", { uri: "mcp://ceo/dashboard" });
            const textValue = result?.contents?.find((item: any) => typeof item.text === "string")?.text;
            if (!textValue) throw new Error("MCP dashboard resource returned no readable content.");
            try { return JSON.parse(textValue); } catch { throw new Error("MCP dashboard resource is not valid JSON."); }
          });
          return privateJson({ dashboard, source: "IM_THE_CEO_MCP", reviewEvidence: "Only source-provided dual-review status is recognized; dashboard does not create approvals." }, request, 5);
        }
        if (url.pathname === "/api/resources" && request.method === "GET") {
          const resources = await cachedMcp(`${claims.sub}:resources`, () => mcpRequest(env, "resources/list"), 30000);
          return privateJson({ resources, source: "IM_THE_CEO_MCP" }, request, 30);
        }
        if (url.pathname === "/api/resource" && request.method === "GET") {
          const uri = url.searchParams.get("uri");
          if (!uri || !uri.startsWith("mcp://")) return json({ error: "A valid MCP resource URI is required." }, 400);
          const allowedResourceUris = new Set(["mcp://ceo/dashboard", "mcp://ceo/private-memory", "mcp://reports/approved", "mcp://reports/pending", "mcp://learning/approved", "mcp://audit/recent", "mcp://organization/departments", "mcp://directives/recent"]);
          if (!allowedResourceUris.has(uri)) return json({ error: "Resource is not exposed to the CEO dashboard client." }, 403);
          const result = await cachedMcp(`${claims.sub}:resource:${uri}`, () => mcpRequest(env, "resources/read", { uri }), uri === "mcp://ceo/private-memory" ? 1000 : 5000);
          const contents = Array.isArray(result?.contents) ? result.contents : [];
          const resource = contents.map((item: any) => {
            if (typeof item.text !== "string") return item;
            try { return { ...item, data: JSON.parse(item.text), text: undefined }; } catch { return item; }
          });
          return privateJson({ resource, source: "IM_THE_CEO_MCP" }, request, uri === "mcp://ceo/private-memory" ? 0 : 5);
        }
        if (url.pathname === "/api/tools" && request.method === "GET") {
          const tools = await cachedMcp(`${claims.sub}:tools`, () => mcpRequest(env, "tools/list"), 30000);
          return privateJson({ tools, source: "IM_THE_CEO_MCP" }, request, 30);
        }
        if (url.pathname === "/api/report" && request.method === "GET") {
          const id = url.searchParams.get("id") || "";
          if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "A valid report ID is required." }, 400);
          const report = await mcpRest(env, `/v1/reports/${id}`);
          return privateJson({ report, source: "IM_THE_CEO_MCP" }, request, 0);
        }
        if (url.pathname === "/api/tool" && request.method === "POST") {
          const raw = await request.text();
          if (raw.length > 16000) return json({ error: "Request body too large." }, 413);
          let body: { name?: string; arguments?: Record<string, unknown> };
          try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON request." }, 400); }
          const readOnlyAllowlist = new Set(["get_ceo_dashboard", "get_company_policy_stack", "check_approval_required"]);
          if (!body.name || !readOnlyAllowlist.has(body.name)) return json({ error: "Tool not permitted through this dashboard API. Only approved read-only tools are enabled." }, 403);
          const result = await mcpRequest(env, "tools/call", { name: body.name, arguments: body.arguments || {} });
          return json({ result, source: "IM_THE_CEO_MCP", invokedBy: claims.email, tool: body.name });
        }
        return json({ error: "Not found." }, 404);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Request failed.";
        const status = message.includes("Access") || message.includes("authorized") || message.includes("assertion") ? 403 : 502;
        return json({ error: status === 403 ? message : "The executive data service is temporarily unavailable." }, status);
      }
    }
    return json({ error: "Not found." }, 404);
  }
};
