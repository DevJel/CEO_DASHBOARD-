import test from "node:test";
import assert from "node:assert/strict";
import { readMcpBaseUrl } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/mcp-config.js";

test("reads an MCP URL from a Secrets Store binding", async () => {
  assert.equal(
    await readMcpBaseUrl({ MCP_URL: { get: async () => "https://mcp.example.com" } }),
    "https://mcp.example.com"
  );
});

test("supports the legacy plain-text URL during staged migration", async () => {
  assert.equal(
    await readMcpBaseUrl({ MCP_URL: "https://mcp.example.com/" }),
    "https://mcp.example.com"
  );
});

test("returns null when the MCP URL is not configured", async () => {
  assert.equal(await readMcpBaseUrl({}), null);
});

test("rejects non-HTTPS and URL injection components", async () => {
  for (const value of [
    "http://mcp.example.com",
    "https://user:pass@mcp.example.com",
    "https://mcp.example.com/path",
    "https://mcp.example.com/?token=secret",
    "https://mcp.example.com/#fragment"
  ]) {
    await assert.rejects(() => readMcpBaseUrl({ MCP_URL: { get: async () => value } }));
  }
});
