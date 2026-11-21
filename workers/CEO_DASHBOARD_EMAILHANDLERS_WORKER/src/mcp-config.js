export async function readMcpBaseUrl(env) {
  const binding = env?.MCP_URL;
  const raw = typeof binding?.get === "function" ? await binding.get() : binding;
  if (typeof raw !== "string" || !raw.trim()) return null;
  const parsed = new URL(raw.trim());
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "im-the-ceo-mcp.imtheceomcp.workers.dev" ||
    parsed.port !== "" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    !["", "/"].includes(parsed.pathname)
  ) {
    throw new Error("CEO_MCP URL must be a trusted HTTPS origin without credentials, query or fragment.");
  }
  return parsed.origin;
}
