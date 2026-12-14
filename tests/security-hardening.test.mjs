import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Dashboard Access JWT verification is bounded and validates issuer, audience, expiry and RS256 signature", async () => {
  const source = await read("../src/index.ts");
  for (const fragment of [
    "token.length < 100 || token.length > 8192",
    "claims.iss !== issuer",
    "claims.aud.includes(env.ACCESS_AUD)",
    "Number.isInteger(claims.exp)",
    "claims.sub",
    'header.alg !== "RS256"',
    "crypto.subtle.verify",
    'redirect: "error"',
    "AbortSignal.timeout(5000)"
  ]) assert.ok(source.includes(fragment), `missing Dashboard Access control: ${fragment}`);
});

test("Dashboard POST APIs enforce same-origin requests and body limits", async () => {
  const source = await read("../src/index.ts");
  assert.ok(source.includes('request.headers.get("origin") !== url.origin'));
  assert.ok(source.includes("declaredLength > 32768"));
  assert.ok(source.includes("request.clone().arrayBuffer().then(body => body.byteLength) > 32768"));
  assert.ok(source.includes('"allow": "GET, POST, OPTIONS"'));
});

test("Dashboard email review proxy uses a private CEO-only credential and pinned handler origin", async () => {
  const dashboard = await read("../src/index.ts");
  assert.ok(dashboard.includes("EMAIL_REVIEW_PROXY_TOKEN.get()"));
  assert.ok(dashboard.includes('"x-ceo-email-proxy-token": proxyToken'));
  assert.ok(dashboard.includes('"https://im-the-ceo-email-handler.imtheceomcp.workers.dev"'));
  assert.ok(dashboard.includes("await verifyAccess(request, env)"));
  assert.ok(!dashboard.includes("x-operava-email-proxy-token"));
});

test("Dashboard HTML and email review routes fail closed before forwarding", async () => {
  const dashboard = await read("../src/index.ts");
  assert.ok(dashboard.includes('if (url.pathname === "/" && request.method === "GET")'));
  assert.ok(dashboard.includes('"cache-control": "private, no-store"'));
  assert.ok(dashboard.includes("frame-src 'self'"));
  assert.ok(dashboard.includes('if (!accessAssertion)'));
  assert.ok(dashboard.includes('return json({ error: message }, message.includes("authentication is required") ? 401 : 403);'));
});

test("Dashboard binds the proxy credential only from the dedicated CEO Secret Store", async () => {
  const dashboard = JSON.parse(await read("../wrangler.jsonc"));
  const binding = (dashboard.secrets_store_secrets || []).find(item => item.binding === "EMAIL_REVIEW_PROXY_TOKEN");
  assert.equal(binding?.store_id, "5ee7e9a0c61143849ce9e226fdd30393");
  assert.equal(binding?.secret_name, "EMAIL_REVIEW_PROXY_TOKEN");
});

test("Dashboard observability does not persist sensitive request or trace data", async () => {
  const dashboard = JSON.parse(await read("../wrangler.jsonc"));
  assert.equal(dashboard.observability?.redact_query_string, true);
  assert.equal(dashboard.observability?.logs?.enabled, false);
  assert.equal(dashboard.observability?.logs?.invocation_logs, false);
  assert.equal(dashboard.observability?.logs?.persist, false);
  assert.equal(dashboard.observability?.traces?.enabled, false);
  assert.equal(dashboard.observability?.traces?.persist, false);
});
