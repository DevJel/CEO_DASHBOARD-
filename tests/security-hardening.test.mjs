import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("reviewer Access JWT verification is bounded and validates issuer, audience, expiry and RS256 signature", async () => {
  const source = await read("../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/reviewer-auth.js");
  for (const fragment of [
    "compact.length < 100 || compact.length > 8192",
    "claims.iss !== issuer",
    "claims.aud.includes(env.ACCESS_AUD)",
    "Number.isInteger(claims.exp)",
    "claims.sub",
    'header.alg !== "RS256"',
    "crypto.subtle.verify",
    'redirect: "error"',
    "AbortSignal.timeout(5000)"
  ]) assert.ok(source.includes(fragment), `missing reviewer JWT control: ${fragment}`);
});

test("Email Handler MCP URL is restricted to the approved CEO MCP HTTPS host", async () => {
  const source = await read("../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/mcp-config.js");
  assert.ok(source.includes('parsed.hostname !== "im-the-ceo-mcp.imtheceomcp.workers.dev"'));
  assert.ok(source.includes('parsed.protocol !== "https:"'));
  assert.ok(source.includes("parsed.username"));
  assert.ok(source.includes("parsed.password"));
  assert.ok(source.includes("parsed.search"));
  assert.ok(source.includes("parsed.hash"));
});

test("Dashboard POST APIs enforce same-origin requests and body limits", async () => {
  const source = await read("../src/index.ts");
  assert.ok(source.includes('request.headers.get("origin") !== url.origin'));
  assert.ok(source.includes("declaredLength > 32768"));
  assert.ok(source.includes("bodyBytes.byteLength > 32768"));
});

test("Email review APIs require a private server-to-server proxy credential", async () => {
  const dashboard = await read("../src/index.ts");
  const emailWorker = await read("../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/index.js");
  assert.ok(dashboard.includes("EMAIL_REVIEW_PROXY_TOKEN.get()"));
  assert.ok(dashboard.includes('"x-operava-email-proxy-token": proxyToken'));
  assert.ok(emailWorker.includes('request.headers.get("x-operava-email-proxy-token")'));
  assert.ok(emailWorker.includes('crypto.subtle.digest("SHA-256"'));
  assert.ok(emailWorker.includes("proxyMismatch !== 0"));
});

test("Dashboard and Email Handler configs bind the cross-account proxy secret locally", async () => {
  const dashboard = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  const emailWorker = JSON.parse(await readFile(new URL("../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/wrangler.jsonc", import.meta.url), "utf8"));
  const dashboardBinding = (dashboard.secrets_store_secrets || []).find(item => item.binding === "EMAIL_REVIEW_PROXY_TOKEN");
  const emailBinding = (emailWorker.secrets_store_secrets || []).find(item => item.binding === "EMAIL_REVIEW_PROXY_TOKEN");
  assert.equal(dashboardBinding?.store_id, "5ee7e9a0c61143849ce9e226fdd30393");
  assert.equal(dashboardBinding?.secret_name, "EMAIL_REVIEW_PROXY_TOKEN");
  assert.equal(emailBinding?.store_id, "d788b8e2a7124ed4983520b7cf9c8357");
  assert.equal(emailBinding?.secret_name, "EMAIL_REVIEW_PROXY_TOKEN");
});
