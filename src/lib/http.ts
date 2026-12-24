const encoder = new TextEncoder();

export function createRequestId(): string {
  return crypto.randomUUID();
}

export function baseSecurityHeaders(requestId?: string): Record<string, string> {
  return {
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cross-origin-resource-policy": "same-origin",
    "x-permitted-cross-domain-policies": "none",
    ...(requestId ? { "x-request-id": requestId } : {})
  };
}

export function json(
  data: unknown,
  status = 200,
  extra: Record<string, string> = {},
  requestId?: string
): Response {
  const id = requestId || createRequestId();
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...baseSecurityHeaders(id),
      ...extra
    }
  });
}

export async function privateJson(
  data: unknown,
  request: Request,
  maxAge = 5,
  requestId?: string
): Promise<Response> {
  const id = requestId || createRequestId();
  const body = JSON.stringify(data);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(body)));
  const etag = '"' + [...digest].map(b => b.toString(16).padStart(2, "0")).join("") + '"';
  const headers: Record<string, string> = {
    "cache-control":
      maxAge === 0
        ? "private, no-store"
        : `private, max-age=${maxAge}, must-revalidate, stale-while-revalidate=10`,
    ...(maxAge === 0 ? {} : { etag }),
    vary: "Cookie, CF-Access-JWT-Assertion",
    ...baseSecurityHeaders(id)
  };
  if (maxAge !== 0 && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}

export function buildHtmlResponse(
  html: string,
  options: { allowFraming?: boolean; requestId?: string } = {}
): Response {
  const nonceBytes = crypto.getRandomValues(new Uint8Array(18));
  const nonce = btoa(String.fromCharCode(...nonceBytes));
  const page = html
    .replace("<style>", `<style nonce="${nonce}">`)
    .replace("<script>", `<script nonce="${nonce}">`);
  const frameDirective = options.allowFraming ? "" : " frame-ancestors 'none'; upgrade-insecure-requests;";
  const headers: Record<string, string> = {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store",
    "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; frame-src 'self'; base-uri 'none';${frameDirective} form-action 'self'; object-src 'none'; font-src 'self'`,
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    ...baseSecurityHeaders(options.requestId || createRequestId())
  };
  if (!options.allowFraming) {
    headers["x-frame-options"] = "DENY";
    headers["cross-origin-opener-policy"] = "same-origin";
    headers["strict-transport-security"] = "max-age=31536000; includeSubDomains; preload";
  }
  return new Response(page, { status: 200, headers });
}
