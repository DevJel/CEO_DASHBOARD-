export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtSeconds: number;
  retryAfterSeconds: number;
}

const MAX_BUCKETS = 1000;
const buckets = new Map<string, number[]>();

export function getClientKey(request: Request, fallback = "anonymous"): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 64);
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded.trim()) return forwarded.split(",")[0].trim().slice(0, 64);
  return fallback;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const existing = buckets.get(key);
  const fresh = existing ? existing.filter(ts => ts > cutoff) : [];

  if (fresh.length >= maxRequests) {
    const oldest = fresh[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, fresh);
    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      resetAtSeconds: Math.ceil((oldest + windowMs) / 1000),
      retryAfterSeconds
    };
  }

  fresh.push(nowMs);
  if (!buckets.has(key) && buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) buckets.delete(oldestKey);
  }
  buckets.set(key, fresh);

  const oldest = fresh[0] ?? nowMs;
  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - fresh.length),
    resetAtSeconds: Math.ceil((oldest + windowMs) / 1000),
    retryAfterSeconds: 0
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "x-ratelimit-limit": String(result.limit),
    "x-ratelimit-remaining": String(result.remaining),
    "x-ratelimit-reset": String(result.resetAtSeconds),
    ...(result.allowed ? {} : { "retry-after": String(result.retryAfterSeconds) })
  };
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
