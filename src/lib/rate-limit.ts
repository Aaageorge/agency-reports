import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

// Rate limiting via Upstash Redis when configured. When UPSTASH_* env vars
// are missing we fall back to a per-instance in-memory fixed-window limiter —
// rate limits still work (per serverless instance) instead of being disabled.

const hasRedis =
  !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

if (!hasRedis) {
  console.warn(
    "[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN not set — using in-memory fallback (per-instance limits)"
  );
}

const redis = hasRedis
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

/* ------------------------- in-memory fallback ------------------------- */

interface WindowEntry {
  count: number;
  resetAt: number;
}

// key -> window state. Bounded: expired entries are swept lazily.
const memoryWindows = new Map<string, WindowEntry>();
const MEMORY_MAX_KEYS = 10_000;

function memoryLimit(
  bucket: string,
  maxRequests: number,
  windowMs: number,
  key: string
): { success: boolean } {
  const now = Date.now();
  const mapKey = `${bucket}:${key}`;
  let entry = memoryWindows.get(mapKey);
  if (!entry || entry.resetAt <= now) {
    if (memoryWindows.size >= MEMORY_MAX_KEYS) {
      // Sweep expired entries; if still full, drop the oldest.
      memoryWindows.forEach((v, k) => {
        if (v.resetAt <= now) memoryWindows.delete(k);
      });
      if (memoryWindows.size >= MEMORY_MAX_KEYS) {
        const oldest = memoryWindows.keys().next().value;
        if (oldest) memoryWindows.delete(oldest);
      }
    }
    entry = { count: 0, resetAt: now + windowMs };
    memoryWindows.set(mapKey, entry);
  }
  entry.count += 1;
  return { success: entry.count <= maxRequests };
}

type Duration = Parameters<typeof Ratelimit.slidingWindow>[1];

function durationToMs(d: Duration): number {
  const [n, unit] = String(d).split(" ");
  const mult = unit?.startsWith("d")
    ? 86_400_000
    : unit?.startsWith("h")
      ? 3_600_000
      : unit?.startsWith("m")
        ? 60_000
        : 1000;
  return Number(n) * mult;
}

/* ------------------------------ limiters ------------------------------ */

export interface RateLimiter {
  limit: (key: string) => Promise<{ success: boolean }>;
}

function makeLimiter(
  prefix: string,
  maxRequests: number,
  window: Duration
): RateLimiter | null {
  if (redis) {
    return new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxRequests, window),
      prefix,
      analytics: true,
    });
  }
  return {
    limit: async (key: string) =>
      memoryLimit(prefix, maxRequests, durationToMs(window), key),
  };
}

// Auth callback / session exchange — generous but bounded
export const authLimiter = makeLimiter("rl:auth", 100, "15 m");

// General sensitive API routes
export const apiLimiter = makeLimiter("rl:api", 10, "1 m");

// Admin endpoints — strictest
export const adminLimiter = makeLimiter("rl:admin", 5, "1 m");

/** Per-key hourly limiter for the public API (plan-based quotas). */
export function hourlyApiLimiter(maxPerHour: number): RateLimiter | null {
  if (redis) {
    return new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxPerHour, "1 h"),
      prefix: `rl:apikey:${maxPerHour}`,
      analytics: false,
    });
  }
  return {
    limit: async (key: string) =>
      memoryLimit(`rl:apikey:${maxPerHour}`, maxPerHour, durationToMs("1 h"), key),
  };
}

/**
 * Returns a 429 Response when the caller exceeds the limit, or null to
 * continue. Keyed by client IP (x-forwarded-for) by default.
 */
export async function rateLimit(
  request: Request,
  limiter: RateLimiter | null = apiLimiter,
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
