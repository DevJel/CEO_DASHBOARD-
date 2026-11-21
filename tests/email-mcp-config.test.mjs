import test from "node:test";
import assert from "node:assert/strict";
import { readMcpBaseUrl } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/mcp-config.js";

test("reads an MCP URL from a Secrets Store binding", async () => {
  assert.equal(
    await readMcpBaseUrl({ MCP_URL: { get: async () => "https://im-the-ceo-mcp.imtheceomcp.workers.dev" } }),
    "https://im-the-ceo-mcp.imtheceomcp.workers.dev"
  );
});

test("supports the legacy plain-text URL during staged migration", async () => {
  assert.equal(
    await readMcpBaseUrl({ MCP_URL: "https://im-the-ceo-mcp.imtheceomcp.workers.dev/" }),
    "https://im-the-ceo-mcp.imtheceomcp.workers.dev"
  );
});

test("returns null when the MCP URL is not configured", async () => {
  assert.equal(await readMcpBaseUrl({}), null);
});

test("rejects non-HTTPS and URL injection components", async () => {
  for (const value of [
    "http://im-the-ceo-mcp.imtheceomcp.workers.dev",
    "https://user:pass@im-the-ceo-mcp.imtheceomcp.workers.dev",
    "https://im-the-ceo-mcp.imtheceomcp.workers.dev/path",
    "https://im-the-ceo-mcp.imtheceomcp.workers.dev/?token=secret",
    "https://im-the-ceo-mcp.imtheceomcp.workers.dev/#fragment"
  ]) {
    await assert.rejects(() => readMcpBaseUrl({ MCP_URL: { get: async () => value } }));
  }
});
