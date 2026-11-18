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
const asArrayBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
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
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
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
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, asArrayBuffer(b64url(parts[2])), asArrayBuffer(encoder.encode(`${parts[0]}.${parts[1]}`)));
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
  const sessionHeaders: Record<string, string> = sessionId ? { "mcp-session-id": sessionId, "mcp-protocol-version": "2025-03-26" } : { "mcp-protocol-version": "2025-03-26" };
  const initialized = await post({ jsonrpc: "2.0", method: "notifications/initialized" }, sessionHeaders);
  if (!initialized.ok && initialized.status !== 202) throw new Error("MCP session initialization notification failed.");
  const response = await post({ jsonrpc: "2.0", id: 2, method, params: params || {} }, sessionHeaders);
  if (!response.ok) throw new Error(`MCP request failed (HTTP ${response.status}).`);
  const type = response.headers.get("content-type") || "";
  const body = await response.text();
  let payload: McpEnvelope | undefined;
  if (type.includes("application/json")) payload = JSON.parse(body) as McpEnvelope;
  else if (type.includes("text/event-stream")) {
    for (const line of body.split("\n")) if (line.startsWith("data:")) {
      try { const candidate = JSON.parse(line.slice(5).trim()) as McpEnvelope; if (candidate.id === 2) payload = candidate; } catch { /* ignore SSE comments and non-JSON frames */ }
    }
  } else throw new Error("MCP endpoint returned an unsupported content type.");
  if (!payload) throw new Error("MCP endpoint returned no matching JSON-RPC response.");
  if (payload.error) throw new Error(`MCP error ${payload.error.code}: ${payload.error.message}`);
  return payload.result;
}

const html = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#17191d\"><title>CEO Command · Executive Center</title>\n<style>\n:root{color-scheme:dark;--bg:#17191d;--panel:#202329;--panel2:#262a31;--line:#343941;--muted:#a5abb4;--text:#f4f5f6;--orange:#ff6b1a;--green:#38c78b;--amber:#f5b544;--blue:#8bb8e8}\n*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:13px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}\nbutton,input,textarea{font:inherit}button{cursor:pointer}\n.shell{min-height:100vh;display:flex}.sidebar{width:248px;flex:0 0 248px;background:#141416;border-right:1px solid var(--line);padding:14px 10px;display:flex;flex-direction:column;position:sticky;top:0;height:100vh}.brand{display:flex;align-items:center;gap:10px;padding:5px 8px 14px;font-weight:850;letter-spacing:.06em}.brandmark{width:30px;height:30px;border-radius:9px;background:var(--orange);display:grid;place-items:center;color:#fff;font-size:16px}.brand small{display:block;color:var(--muted);font-size:9px;letter-spacing:.13em;margin-top:3px}.connection{border:1px solid #5a2a14;background:#241810;color:#ff9a5a;border-radius:8px;padding:7px 8px;font-size:10px;font-weight:800;margin:0 3px 12px}.nav{overflow:auto;display:grid;gap:2px}.nav button{display:flex;align-items:center;gap:9px;text-align:left;border:0;background:transparent;color:#b8b8be;border-radius:8px;padding:8px;font-size:12px}.nav button:hover{background:#202024}.nav button.active{background:#2a211e;color:#fff;box-shadow:inset 0 0 0 1px #3a2a20;font-weight:800}.nav .num{font-size:10px;color:#767981;width:17px}.sidebar-bottom{margin-top:auto;color:#737780;font-size:10px;padding:10px 7px}.main{min-width:0;flex:1}.topbar{height:60px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 24px;position:sticky;top:0;background:#17191df2;backdrop-filter:blur(14px);z-index:4}.topbar .right{display:flex;align-items:center;gap:10px}.status{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:11px}.dot{width:7px;height:7px;border-radius:50%;background:var(--amber)}.dot.good{background:var(--green)}.content{max-width:1500px;margin:auto;padding:24px}.heading{display:flex;justify-content:space-between;align-items:end;gap:12px;margin-bottom:18px}.eyebrow{color:var(--orange);font-size:10px;letter-spacing:.15em;font-weight:800}.heading h1{font-size:clamp(19px,2.5vw,25px);margin:3px 0;font-weight:850;letter-spacing:-.03em}.sub{color:var(--muted);font-size:11px}.btn{background:var(--orange);border:0;border-radius:8px;color:#fff;padding:8px 12px;font-weight:800;font-size:11px}.btn.secondary{background:var(--panel2);border:1px solid var(--line);color:var(--text)}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.panel{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}.metric{font-size:24px;font-weight:850;margin-top:5px}.label{font-size:10px;color:var(--muted);font-weight:800;letter-spacing:.06em;text-transform:uppercase}.section{margin-top:16px}.section-title{font-size:14px;font-weight:800;margin:0 0 9px}.notice{border:1px solid #79512e;background:#33271d;color:#f2c49c;padding:11px 13px;border-radius:10px;margin-bottom:14px;font-size:11px}.cols{display:grid;grid-template-columns:1.2fr .8fr;gap:12px}.data{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;color:#d8dce2;max-height:65vh;overflow:auto}.empty{padding:24px;text-align:center;color:var(--muted)}.error{color:#ffad91}.item{border-bottom:1px solid var(--line);padding:9px 0}.item:last-child{border-bottom:0}.mobile-menu{display:none}.module-note{color:var(--muted);margin-bottom:12px;font-size:11px}.footer{padding:16px 24px;color:#767b83;border-top:1px solid var(--line);font-size:10px}\n@media(max-width:960px){.sidebar{width:210px;flex-basis:210px}.content{padding:18px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:680px){.shell{display:block}.sidebar{display:none}.topbar{height:54px;padding:0 12px}.mobile-menu{display:block;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:7px}.content{padding:14px}.heading{align-items:start;flex-direction:column}.cols{grid-template-columns:1fr}.grid{gap:8px}.panel{padding:11px}.metric{font-size:20px}.mobile-nav{display:none;gap:5px;overflow:auto;padding:8px 10px;border-bottom:1px solid var(--line)}.mobile-nav.open{display:flex}.mobile-nav button{white-space:nowrap;background:var(--panel2);border:1px solid var(--line);border-radius:7px;padding:7px 9px;color:var(--muted);font-size:10px}.mobile-nav button.active{color:#fff;border-color:var(--orange)}}\n</style></head><body><div class=\"shell\"><aside class=\"sidebar\"><div class=\"brand\"><span class=\"brandmark\">◈</span><div>CEO COMMAND<small>EXECUTIVE CENTER</small></div></div><div class=\"connection\" id=\"sideStatus\">CONNECTING TO MCP</div><nav class=\"nav\" id=\"nav\"></nav><div class=\"sidebar-bottom\">Private executive workspace<br>API-backed · Access controlled</div></aside><div class=\"main\"><header class=\"topbar\"><button class=\"mobile-menu\" id=\"mobileToggle\">☰ Navigation</button><div class=\"status\"><i class=\"dot\" id=\"dot\"></i><span id=\"connection\">Checking connection…</span></div><div class=\"right\"><button class=\"btn secondary\" id=\"refresh\">↻ Refresh</button></div></header><nav class=\"mobile-nav\" id=\"mobileNav\"></nav><main class=\"content\" id=\"view\"><div class=\"empty\">Loading dashboard…</div></main><footer class=\"footer\">CEO-only workspace · MCP is authoritative · Dashboard does not fabricate records or approvals</footer></div></div>\n<script>\nconst modules=[\n{id:\"overview\",label:\"Overview\",name:\"Executive Command Center\",uri:\"mcp://ceo/dashboard\",desc:\"Executive summary, priorities, compliance and organizational health.\"},\n{id:\"inbox\",label:\"Executive Inbox\",name:\"Executive Inbox\",desc:\"Inbox and escalation workflow requires an MCP inbox resource not yet exposed.\"},\n{id:\"departments\",label:\"Departments\",name:\"Departments & Organization\",uri:\"mcp://organization/org-chart\",desc:\"Organization chart and authorized department data.\"},\n{id:\"reports\",label:\"Reports & Intelligence\",name:\"Reports & Intelligence\",uris:[\"mcp://report/ceo-daily\",\"mcp://report/global-standard\"],desc:\"Formal reporting standards and CEO report schema. Report content is not certified without version-bound GM and WQC evidence.\"},\n{id:\"decisions\",label:\"Decisions\",name:\"Decisions\",uri:\"mcp://approvals/matrix\",desc:\"Decision register and decision lifecycle API are not yet exposed.\"},\n{id:\"approvals\",label:\"Approvals\",name:\"Approvals\",uri:\"mcp://approvals/matrix\",desc:\"Approval authority matrix. Actual request queue/action API is not yet exposed.\"},\n{id:\"strategy\",label:\"Strategy & Goals\",name:\"Strategy & Goals\",desc:\"Strategic goals and OKRs require a dedicated MCP resource/API.\"},\n{id:\"projects\",label:\"Projects & Initiatives\",name:\"Projects & Initiatives\",desc:\"Project portfolio and lifecycle API is not yet exposed.\"},\n{id:\"risks\",label:\"Risks & Issues\",name:\"Risks, Issues & Incidents\",desc:\"Risk register and incident APIs are not yet exposed.\"},\n{id:\"ai\",label:\"CEO AI / Command\",name:\"CEO AI / Command\",desc:\"Tool discovery is available; a CEO conversational/command tool is not yet connected.\"},\n{id:\"diole\",label:\"Organizational Learning\",name:\"Organizational Learning · DIOLE\",uri:\"mcp://memory/company\",desc:\"DIOLE learning feed requires an approved learning API. This resource only identifies the memory root.\"},\n{id:\"directives\",label:\"Directives\",name:\"Directives & Executive Actions\",desc:\"Directive issuance, acknowledgement and tracking APIs are not yet exposed.\"},\n{id:\"audit\",label:\"Audit & Governance\",name:\"Audit & Governance\",desc:\"Audit event query/export API is not yet exposed.\"},\n{id:\"notifications\",label:\"Notifications\",name:\"Notifications & Follow-up\",uri:\"mcp://ceo/dashboard\",desc:\"Current dashboard data may include compliance items. Notification preferences and follow-up API are not yet exposed.\"},\n{id:\"memory\",label:\"CEO Private Memory\",name:\"CEO Private Memory\",uri:\"mcp://memory/company\",desc:\"CEO-private memory controls require a dedicated authenticated API. The current resource exposes only a root description.\"},\n{id:\"agenda\",label:\"Agenda & Calendar\",name:\"Agenda & Calendar\",uri:\"mcp://compliance/calendar\",desc:\"Compliance calendar resource; personal agenda integration is not yet connected.\"},\n{id:\"settings\",label:\"Settings & Security\",name:\"Settings & Security\",uris:[\"mcp://branding/company\",\"mcp://tools/registry\"],desc:\"Connection diagnostics, branding and tool registry. Security configuration is managed outside the dashboard.\"}\n];\nlet current=\"overview\", busy=false;\nconst $=id=>document.getElementById(id);\nconst esc=v=>String(v??\"\").replace(/[&<>\"]/g,c=>({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\"}[c]));\nfunction renderNav(){const draw=container=>$(container).innerHTML=modules.map((m,i)=>'<button data-id=\"'+m.id+'\" class=\"'+(m.id===current?'active':'')+'\"><span class=\"num\">'+String(i+1).padStart(2,\"0\")+'</span>'+esc(m.label)+'</button>').join(\"\");draw(\"nav\");draw(\"mobileNav\");document.querySelectorAll(\"[data-id]\").forEach(b=>b.onclick=()=>select(b.dataset.id));}\nfunction select(id){current=id;renderNav();loadPage();}\nasync function api(path,opts={}){const r=await fetch(path,{...opts,cache:\"no-store\",headers:{accept:\"application/json\",...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw new Error(d.error||(\"API error \"+r.status));return d;}\nfunction showConnection(ok,label){$(\"connection\").textContent=label;$(\"sideStatus\").textContent=ok?\"MCP CONNECTED\":\"MCP UNAVAILABLE\";$(\"dot\").className=\"dot \"+(ok?\"good\":\"\");}\nfunction pretty(data){return JSON.stringify(data,null,2);}\nfunction panel(title,data){return '<section class=\"section\"><h2 class=\"section-title\">'+esc(title)+'</h2><div class=\"panel\"><pre class=\"data\">'+esc(pretty(data))+'</pre></div></section>';}\nasync function loadPage(){if(busy)return;busy=true;const m=modules.find(x=>x.id===current);$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">EXECUTIVE CENTER</div><h1>'+esc(m.name)+'</h1><div class=\"sub\">'+esc(m.desc)+'</div></div></div><div class=\"panel\"><div class=\"empty\">Loading from CEO MCP…</div></div>';\ntry{\nlet values=[];\nif(m.uri){values.push({uri:m.uri,data:(await api(\"/api/resource?uri=\"+encodeURIComponent(m.uri))).resource});}\nif(m.uris){for(const uri of m.uris){try{values.push({uri,data:(await api(\"/api/resource?uri=\"+encodeURIComponent(uri))).resource});}catch(e){values.push({uri,error:e.message});}}}\nif(current===\"overview\"){const d=(await api(\"/api/overview\")).dashboard;showConnection(true,\"MCP connected · live data\");const counts=[[\"Open compliance items\",d.open_compliance_items||d.compliance_items],[\"Pending CEO decisions\",d.pending_ceo_decisions||d.pending_decisions],[\"Reports\",d.reports||d.department_reports],[\"Source\",\"IM_THE_CEO_MCP\"]];const cards=counts.map(([k,v])=>'<div class=\"panel\"><div class=\"label\">'+esc(k)+'</div><div class=\"metric\">'+esc(Array.isArray(v)?v.length:v??\"—\")+'</div></div>').join(\"\");$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">LEADERSHIP OVERVIEW</div><h1>'+esc(m.name)+'</h1><div class=\"sub\">Live source · '+esc(new Date().toLocaleString())+'</div></div><button class=\"btn\" onclick=\"loadPage()\">Refresh data</button></div><div class=\"notice\">No report is treated as verified unless GM and WQC review evidence is supplied by MCP and bound to the same report version.</div><div class=\"grid\">'+cards+'</div>'+panel(\"CEO dashboard data\",d)+panel(\"Review gate evidence\",d.review_gate||d.reporting_gate||{status:\"No verifiable dual-review metadata returned; fail-closed\"})}\nelse if(current===\"ai\"){const tools=(await api(\"/api/tools\")).tools;showConnection(true,\"MCP connected · tools discovered\");$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">EXECUTIVE COMMAND</div><h1>'+esc(m.name)+'</h1><div class=\"sub\">Available MCP tools are displayed for inspection. Execution is restricted to approved, read-only tools.</div></div></div>'+panel(\"MCP tool registry\",tools)}\nelse{showConnection(true,\"MCP connected · resources read\");$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">EXECUTIVE CENTER</div><h1>'+esc(m.name)+'</h1><div class=\"sub\">'+esc(m.desc)+'</div></div></div>'+(values.length?values.map(v=>v.error?'<section class=\"section\"><h2 class=\"section-title\">'+esc(v.uri)+'</h2><div class=\"panel error\">'+esc(v.error)+'</div></section>':panel(v.uri,v.data)).join(\"\"):'<div class=\"notice\">This module is mapped in the reference UI, but the corresponding live MCP API/resource has not been implemented. No demo content is displayed.</div>')}\n}catch(e){showConnection(false,\"MCP unavailable\");$(\"view\").innerHTML='<div class=\"heading\"><div><div class=\"eyebrow\">CONNECTION ERROR</div><h1>'+esc(m.name)+'</h1></div><button class=\"btn secondary\" onclick=\"loadPage()\">Retry</button></div><div class=\"panel error\">'+esc(e.message)+'</div><div class=\"notice\">Fail-closed: no sample data, fake approvals, or cached demo values are presented as live records.</div>'}\nfinally{busy=false}}\n$(\"refresh\").onclick=loadPage;$(\"mobileToggle\").onclick=()=>{$(\"mobileNav\").classList.toggle(\"open\")};renderNav();loadPage();\n</script></body></html>";

const loginHtml = String.raw\`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#111214"><meta name="robots" content="noindex,nofollow"><title>Secure access · CEO Command</title>
<style>
:root{color-scheme:dark;--bg:#111214;--panel:#1b1d20;--line:#34363b;--muted:#a1a4aa;--text:#f5f5f4;--orange:#ff6b1a}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 78% 20%,#4a2516 0,transparent 34%),radial-gradient(ellipse at 8% 85%,#25282d 0,transparent 42%),var(--bg);color:var(--text);font:14px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;display:grid;place-items:center;padding:24px;overflow:hidden}
body:before{content:"";position:fixed;inset:0;background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px);background-size:48px 48px;mask-image:linear-gradient(120deg,#000,transparent 75%);pointer-events:none}
.wrap{width:min(100%,1040px);display:grid;grid-template-columns:1.1fr .9fr;gap:44px;align-items:center;position:relative}
.brandline{display:flex;align-items:center;gap:12px;font-weight:850;letter-spacing:.11em;font-size:12px}.mark{width:42px;height:42px;border-radius:13px;background:linear-gradient(145deg,#ff8b43,#e94e0b);display:grid;place-items:center;box-shadow:0 10px 35px #ff6b1a40;color:#fff;font-size:21px}
.kicker{color:#ff8b4b;font-size:10px;font-weight:850;letter-spacing:.22em;margin-top:54px}.hero h1{font-size:clamp(38px,5vw,64px);line-height:1.02;letter-spacing:-.055em;margin:14px 0 18px;max-width:620px}.hero h1 span{color:#ff8240}.hero p{color:#aeb0b5;max-width:480px;font-size:14px;line-height:1.8}.trust{display:flex;gap:18px;flex-wrap:wrap;margin-top:38px;color:#9b9da3;font-size:11px}.trust span{display:flex;align-items:center;gap:7px}.trust i{width:6px;height:6px;border-radius:50%;background:#ff8240}
.card{background:linear-gradient(150deg,#222428f2,#191a1df2);border:1px solid #414349;border-radius:22px;padding:30px;box-shadow:0 30px 100px #0009;backdrop-filter:blur(18px)}.cardtop{display:flex;justify-content:space-between;align-items:center;color:#a8abb1;font-size:10px;letter-spacing:.12em;font-weight:800}.lock{width:38px;height:38px;border:1px solid #55311f;background:#2a1d17;border-radius:11px;display:grid;place-items:center;color:#ff8b4b;font-size:17px}.card h2{font-size:23px;letter-spacing:-.03em;margin:22px 0 6px}.card .desc{color:#a8abb1;font-size:12px;margin:0 0 24px}.accessbtn{display:flex;align-items:center;justify-content:center;gap:10px;text-decoration:none;background:linear-gradient(100deg,#ff7b2f,#ed5b13);color:white;font-weight:850;border-radius:11px;padding:14px 16px;box-shadow:0 10px 28px #ff6b1a30;transition:transform .2s,filter .2s}.accessbtn:hover{transform:translateY(-1px);filter:brightness(1.08)}.fine{display:flex;gap:9px;margin-top:18px;color:#92959b;font-size:10px;line-height:1.6}.fine b{color:#d4d5d8}.rule{height:1px;background:#34363b;margin:24px 0 18px}.foot{font-size:10px;color:#74777e;line-height:1.7}.foot strong{color:#c5c6c9;font-weight:700}.error{display:none;color:#ffb28f;background:#392219;border:1px solid #74442d;padding:9px 11px;border-radius:8px;font-size:11px;margin-top:12px}
@media(max-width:760px){body{padding:18px}.wrap{grid-template-columns:1fr;gap:26px;max-width:480px}.kicker{margin-top:28px}.hero h1{font-size:42px}.hero p{font-size:13px}.trust{margin-top:20px}.card{padding:23px;border-radius:17px}}
</style></head><body><main class="wrap"><section class="hero"><div class="brandline"><span class="mark">◈</span><span>CEO COMMAND<br><small style="color:#8e9299;font-size:9px;letter-spacing:.2em">EXECUTIVE CENTER</small></span></div><div class="kicker">PRIVATE EXECUTIVE WORKSPACE</div><h1>Clarity to lead.<br><span>Confidence to act.</span></h1><p>A secure command environment for executive intelligence, organizational oversight, decisions and strategic direction.</p><div class="trust"><span><i></i> CEO identity protected</span><span><i></i> Private by design</span><span><i></i> Auditable operations</span></div></section>
<section class="card"><div class="cardtop"><span>SECURE SIGN-IN</span><span class="lock">⌑</span></div><h2>Welcome back.</h2><p class="desc">Authenticate to continue to your executive workspace.</p><a class="accessbtn" href="/session">Continue with secure sign-in <span aria-hidden="true">→</span></a><div class="error" id="err">Your identity could not be verified. Please retry or contact your administrator.</div><div class="fine"><span>◈</span><span>Sign-in is handled by <b>Cloudflare Access</b>. Your password and second factor are never collected or stored by this dashboard page.</span></div><div class="rule"></div><div class="foot"><strong>Restricted access</strong><br>Authorized CEO identity only · Session verification required<br><br>CEO Command · Private executive systems</div></section></main></body></html>\`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "allow": "GET, OPTIONS" } });
    if (url.pathname === "/healthz" && request.method === "GET") return json({ ok: true, service: "ceo-dashboard-worker", mcpConfigured: Boolean(env.MCP_URL && env.MCP_TOKEN) });
    const pageHeaders = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'", "referrer-policy": "no-referrer", "x-frame-options": "DENY" };
    if (url.pathname === "/" && request.method === "GET") return new Response(loginHtml, { headers: pageHeaders });
    if (url.pathname === "/session" && request.method === "GET") {
      try { await verifyAccess(request, env); return new Response(html, { headers: pageHeaders }); }
      catch { return new Response(loginHtml, { status: 401, headers: pageHeaders }); }
    }
    if (url.pathname.startsWith("/api/")) {
      if (!["GET", "POST"].includes(request.method)) return json({ error: "Method not allowed." }, 405);
      try {
        const claims = await verifyAccess(request, env);
        if (url.pathname === "/api/overview" && request.method === "GET") {
          const result = await mcpRequest(env, "resources/read", { uri: "mcp://ceo/dashboard" });
          const textValue = result?.contents?.find((item: any) => typeof item.text === "string")?.text;
          if (!textValue) return json({ error: "MCP dashboard resource returned no readable content." }, 502);
          let dashboard: unknown;
          try { dashboard = JSON.parse(textValue); } catch { return json({ error: "MCP dashboard resource is not valid JSON." }, 502); }
          return json({ dashboard, source: "IM_THE_CEO_MCP", fetchedAt: new Date().toISOString(), authenticatedAs: claims.email, reviewEvidence: "Only source-provided metadata is recognized; dashboard does not create approvals." });
        }
        if (url.pathname === "/api/resources" && request.method === "GET") {
          return json({ resources: await mcpRequest(env, "resources/list"), source: "IM_THE_CEO_MCP" });
        }
        if (url.pathname === "/api/resource" && request.method === "GET") {
          const uri = url.searchParams.get("uri");
          if (!uri || !uri.startsWith("mcp://")) return json({ error: "A valid MCP resource URI is required." }, 400);
          const allowedResourceUris = new Set(["mcp://ceo/dashboard", "mcp://organization/org-chart", "mcp://organization/reporting-chain", "mcp://organization/department-authority", "mcp://report/ceo-daily", "mcp://report/global-standard", "mcp://approvals/matrix", "mcp://branding/company", "mcp://tools/registry", "mcp://memory/company", "mcp://compliance/calendar"]);
          const allowedDepartmentResource = /^mcp:\/\/department\/[a-z0-9-]+(?:\/(?:charter|instructions))?$/i.test(uri);
          if (!allowedResourceUris.has(uri) && !allowedDepartmentResource) return json({ error: "Resource is not exposed to the CEO dashboard client." }, 403);
          const result = await mcpRequest(env, "resources/read", { uri });
          const contents = Array.isArray(result?.contents) ? result.contents : [];
          const resource = contents.map((item: any) => {
            if (typeof item.text !== "string") return item;
            try { return { ...item, data: JSON.parse(item.text), text: undefined }; } catch { return item; }
          });
          return json({ resource, source: "IM_THE_CEO_MCP", fetchedAt: new Date().toISOString() });
        }
        if (url.pathname === "/api/tools" && request.method === "GET") {
          return json({ tools: await mcpRequest(env, "tools/list"), source: "IM_THE_CEO_MCP" });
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
        return json({ error: message }, status);
      }
    }
    return json({ error: "Not found." }, 404);
  }
};
