const decoder = new TextDecoder();
const encoder = new TextEncoder();

function decodePart(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(decoder.decode(Uint8Array.from(atob(normalized), c => c.charCodeAt(0))));
}
async function verifyAccessJwt(token, env) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) throw new Error("Access identity verification is not configured.");
  const compact = String(token || "");
  if (compact.length < 100 || compact.length > 8192) throw new Error("Invalid Access token length.");
  const parts = compact.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) throw new Error("Invalid Access token.");
  const header = decodePart(parts[0]);
  const claims = decodePart(parts[1]);
  const issuer = "https://" + env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(env.ACCESS_AUD)) throw new Error("Access issuer or audience mismatch.");
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(claims.exp) || claims.exp <= now || (claims.nbf && (!Number.isInteger(claims.nbf) || claims.nbf > now + 30)) || !claims.sub || typeof claims.email !== "string" || !claims.email.trim() || claims.email_verified === false) throw new Error("Access token is expired or lacks a verified identity.");
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported Access token signature.");
  const jwksUrl = issuer + "/cdn-cgi/access/certs";
  const jwksResponse = await fetch(jwksUrl, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000), redirect: "error" });
  if (!jwksResponse.ok) throw new Error("Access signing keys are unavailable.");
  const jwks = await jwksResponse.json();
  const jwk = (jwks.keys || []).find(key => key.kid === header.kid);
  if (!jwk || (jwk.use && jwk.use !== "sig") || (jwk.alg && jwk.alg !== "RS256")) throw new Error("Access signing key not found or not valid for RS256 signatures.");
  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signature = Uint8Array.from(atob(parts[2].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const signed = encoder.encode(parts[0] + "." + parts[1]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signed)) throw new Error("Access token signature is invalid.");
  return { email: String(claims.email).toLowerCase(), subject: claims.sub };
}

export async function requireReviewer(request, env, allowedRoles = []) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return { ok: false, status: 401, error: "Authentication required." };
  try {
    const identity = await verifyAccessJwt(auth.slice(7), env);
    let directory = {};
    try {
      const raw = await env.EMAIL_REVIEWER_MAP?.get();
      if (raw) directory = JSON.parse(raw);
    } catch {
      // A missing reviewer map must not prevent the explicitly configured CEO fallback.
    }
    let roles = Array.isArray(directory[identity.email]) ? directory[identity.email] : [];
    if (!roles.length) {
      const adminEmail = await env.ADMIN_EMAIL?.get?.().catch(() => "");
      if (adminEmail && identity.email === adminEmail.trim().toLowerCase()) roles = ["ceo"];
    }
    if (!roles.some(role => allowedRoles.includes(role))) return { ok: false, status: 403, error: "This reviewer is not authorized for this action." };
    return { ok: true, identity, roles };
  } catch {
    return { ok: false, status: 401, error: "Reviewer identity could not be verified." };
  }
}
