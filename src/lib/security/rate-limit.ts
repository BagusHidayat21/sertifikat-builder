const PRUNE_THRESHOLD = 2000;

const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  ok: boolean;
  retryAfterSec: number;
}

function pruneStale(now: number, windowMs: number) {
  for (const [key, timestamps] of buckets) {
    const active = timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else if (active.length !== timestamps.length) {
      buckets.set(key, active);
    }
  }
}

/**
 * Lightweight in-memory sliding-window rate limiter per process.
 * Guards heavy API routes (SMTP, storage upload, image proxy) against accidental floods and abuse.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  if (buckets.size > PRUNE_THRESHOLD) {
    pruneStale(now, windowMs);
  }

  const existing = buckets.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, active);
    return { ok: false, retryAfterSec };
  }

  active.push(now);
  buckets.set(key, active);
  return { ok: true, retryAfterSec: 0 };
}

/** Extracts the best available client IP from reverse-proxy headers. */
export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",", 1)[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}
