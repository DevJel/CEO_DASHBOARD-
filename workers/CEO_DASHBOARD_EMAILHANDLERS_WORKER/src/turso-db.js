const encoder = new TextEncoder();

async function secretValue(binding) {
  if (!binding) return "";
  return typeof binding === "string" ? binding : await binding.get();
}
function encodeValue(value) {
  if (value === null || value === undefined) return { type: "null" };
  if (typeof value === "boolean") return { type: "integer", value: value ? "1" : "0" };
  if (typeof value === "number") return Number.isInteger(value)
    ? { type: "integer", value: String(value) }
    : { type: "float", value };
  if (value instanceof Uint8Array) {
    let binary = "";
    for (const byte of value) binary += String.fromCharCode(byte);
    return { type: "blob", value: btoa(binary) };
  }
  return { type: "text", value: String(value) };
}
function decodeValue(value) {
  if (!value || value.type === "null") return null;
  if (value.type === "integer") {
    const n = Number(value.value);
    return Number.isSafeInteger(n) ? n : value.value;
  }
  if (value.type === "float") return Number(value.value);
  if (value.type === "blob") return value.value;
  return value.value ?? null;
}
function rowsFrom(result) {
  const cols = result?.cols || [];
  return (result?.rows || []).map(row => {
    if (!Array.isArray(row)) return row;
    const output = {};
    cols.forEach((col, index) => { output[col.name] = decodeValue(row[index]); });
    return output;
  });
}
async function execute(env, sql, args = []) {
  const [rawUrl, token] = await Promise.all([
    secretValue(env.TURSO_DATABASE_URL),
    secretValue(env.TURSO_AUTH_TOKEN)
  ]);
  if (!rawUrl || !token || token === "PENDING_TURSO_DATABASE_TOKEN") {
    throw new Error("Turso connection is not configured.");
  }
  const url = new URL(rawUrl.startsWith("libsql://") ? rawUrl.replace("libsql://", "https://") : rawUrl);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".turso.io")) {
    throw new Error("Turso endpoint is not an approved HTTPS Turso host.");
  }
  const response = await fetch(new URL("/v2/pipeline", url.origin), {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      requests: [{
        type: "execute",
        stmt: { sql, args: args.map(encodeValue) }
      }, { type: "close" }]
    }),
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Turso query failed with HTTP " + response.status + ".");
  const payload = await response.json();
  const item = payload?.results?.find(entry => entry.type === "ok");
  if (!item) throw new Error("Turso returned no query result.");
  const result = item.response?.result;
  if (!result) throw new Error("Turso returned an invalid query result.");
  return result;
}
export function tursoDb(env) {
  const prepare = sql => ({
    bind(...args) {
      return {
        async run() {
          const result = await execute(env, sql, args);
          return { success: true, meta: { changes: result.affected_row_count || 0, last_row_id: result.last_insert_rowid || null } };
        },
        async all() {
          const result = await execute(env, sql, args);
          return { success: true, results: rowsFrom(result), meta: { changes: result.affected_row_count || 0 } };
        },
        async first(columnName) {
          const result = await execute(env, sql, args);
          const row = rowsFrom(result)[0] || null;
          return columnName && row ? row[columnName] : row;
        }
      };
    },
    async run() { return prepare(sql).bind().run(); },
    async all() { return prepare(sql).bind().all(); },
    async first(columnName) { return prepare(sql).bind().first(columnName); }
  });
  return { prepare };
}
