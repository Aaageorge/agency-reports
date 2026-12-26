import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

// Rate limiting via Upstash Redis. If env vars are missing (local dev),
// limiters are disabled and rateLimit() is a no-op — set
// UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN in production.

const hasRedis =
  !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

if (!hasRedis && process.env.NODE_ENV === "production") {
  console.warn("[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN not set — rate limiting disabled");
}

const redis = hasRedis
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

function makeLimiter(
  prefix: string,
  maxRequests: number,
  window: Parameters<typeof Ratelimit.slidingWindow>[1]
) {
  if (!redis) return null;
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(maxRequests, window),
    prefix,
    analytics: true,
  });
}

// Auth callback / session exchange — generous but bounded
export const authLimiter = makeLimiter("rl:auth", 100, "15 m");

// General sensitive API routes
export const apiLimiter = makeLimiter("rl:api", 10, "1 m");

// Admin endpoints — strictest
export const adminLimiter = makeLimiter("rl:admin", 5, "1 m");

type Limiter = NonNullable<ReturnType<typeof makeLimiter>>;

/** Per-key hourly limiter for the public API (plan-based quotas). */
export function hourlyApiLimiter(maxPerHour: number): Limiter | null {
  if (!redis) return null;
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(maxPerHour, "1 h"),
    prefix: `rl:apikey:${maxPerHour}`,
    analytics: false,
  });
}

/**
 * Returns a 429 Response when the caller exceeds the limit, or null to
 * continue. Keyed by client IP (x-forwarded-for) by default.
 */
export async function rateLimit(
  request: Request,
  limiter: Limiter | null = apiLimiter,
  key?: string
): Promise<NextResponse | null> {
  if (!limiter) return null;
  const ip =
    key ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  const { success } = await limiter.limit(ip);
  if (!success) {
    return NextResponse.json(
      { error: "Too many requests — please slow down and try again." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
  return null;
}
