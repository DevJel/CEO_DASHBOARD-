import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const config = JSON.parse(await readFile(
  new URL("../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/wrangler.jsonc", import.meta.url),
  "utf8"
));

test("Email Handler MCP endpoint is resolved from the Operava Secret Store", () => {
  assert.equal(config.account_id, "d33b1b4666f334f763903c86728a3e74");
  assert.equal(Object.hasOwn(config.vars || {}, "MCP_URL"), false, "MCP_URL must not be a plaintext Worker variable");
  const binding = (config.secrets_store_secrets || []).find(item => item.binding === "MCP_URL");
  assert.ok(binding, "MCP_URL Secrets Store binding is required");
  assert.equal(binding.store_id, "d788b8e2a7124ed4983520b7cf9c8357");
  assert.equal(binding.secret_name, "MCP_URL");
});

test("Email Handler config declares its required dependency bindings", () => {
  const secrets = new Map((config.secrets_store_secrets || []).map(item => [item.binding, item]));
  for (const name of [
    "MCP_TOKEN", "EMAIL_REVIEW_PROXY_TOKEN", "TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN", "EMAIL_REVIEWER_MAP",
    "OTP_FORWARD_TO", "EMAIL_HASH_PEPPER", "EMAIL_CONTACT_ENCRYPTION_KEY",
    "EMAIL_OPS_ALERT_TO", "SES_SMTP_HOST", "SES_SMTP_PORT", "SES_SMTP_REGION",
    "SES_SMTP_USERNAME", "SES_SMTP_PASSWORD"
  ]) assert.ok(secrets.has(name), `missing Secrets Store binding: ${name}`);

  const buckets = new Map((config.r2_buckets || []).map(item => [item.binding, item.bucket_name]));
  assert.equal(buckets.get("EMAIL_RAW"), "ceo-dashboard-email-handlers-test");
  assert.equal(buckets.get("EMAIL_DOCUMENTS"), "ceo-dashboard-email-documents-test");

  const queues = config.queues || {};
  assert.ok(queues.producers?.some(item => item.binding === "EMAIL_QUEUE" && item.queue === "ceo-dashboard-email-delay-test"));
  assert.ok(queues.consumers?.some(item => item.queue === "ceo-dashboard-email-delay-test" && item.dead_letter_queue === "ceo-dashboard-email-delay-test-dlq"));
  assert.ok(config.kv_namespaces?.some(item => item.binding === "EMAIL_ALERTS" && item.id === "a46c86413ea64d09975dc9606f16e03d"));
});
