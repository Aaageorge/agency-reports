import type { PlanId } from "@/lib/plans";
import { getPlan } from "@/lib/plans";

export type Plan = PlanId;

export const PLAN_HIERARCHY: Record<Plan, number> = {
  free: 0,
  starter: 1,
  pro: 2,
  agency: 3,
};

export type PlatformFamily = "meta" | "google" | "ga4" | "tiktok" | string;

// Map a concrete platform slug to its billing family. Meta's three surfaces
// (ads, page, instagram) count as ONE platform family.
export function platformFamily(platform: string): PlatformFamily {
  switch (platform) {
    case "meta_ads":
    case "facebook_page":
    case "instagram":
      return "meta";
    case "ga4":
      return "ga4";
    case "google_ads":
      return "google";
    case "tiktok_ads":
      return "tiktok";
    default:
      return platform;
  }
}

export interface PlanFeatureLimits {
  clients: number;
  /** Max distinct platform families the agency may connect. */
  platforms: number;
  pages: number;
  templates: number;
  aiInsights: boolean;
  whiteLabel: boolean | "partial" | "full";
  team: number;
  api: boolean;
  scheduledReports: boolean;
  alerts: boolean;
}

export const PLAN_LIMITS: Record<Plan, PlanFeatureLimits> = {
  free: {
    clients: 1,
    platforms: 1, // Meta family only
    pages: 5,
    templates: 1,
    aiInsights: false,
    whiteLabel: false,
    team: Infinity, // unlimited team members
    api: false,
    scheduledReports: false,
    alerts: false,
  },
  starter: {
    clients: 3,
    platforms: 4,
    pages: 20,
    templates: 5,
    aiInsights: false,
    whiteLabel: false,
    team: Infinity,
    api: false,
    scheduledReports: false,
    alerts: false,
  },
  pro: {
    clients: 5,
    platforms: 4,
    pages: Infinity,
    templates: 20,
    aiInsights: false,
    whiteLabel: true,
    team: Infinity,
    api: true,
    scheduledReports: true,
    alerts: false,
  },
  agency: {
    clients: 20,
    platforms: 4,
    pages: Infinity,
    templates: Infinity,
    aiInsights: true,
    whiteLabel: "full",
    team: Infinity,
    api: true,
    scheduledReports: true,
    alerts: true,
  },
};

const ENTITLED_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * Effective plan for limit enforcement: a cancelled/expired paid plan
 * downgrades to Free even though subscriptions.plan still says "pro".
 */
export function effectivePlanId(
  sub: { plan?: string | null; status?: string | null } | null | undefined
): Plan {
  const planId = getPlan(sub?.plan ?? undefined)?.id ?? "free";
  if (planId === "free") return "free";
  return ENTITLED_STATUSES.has(sub?.status ?? "") ? planId : "free";
}

export function hasAccess(userPlan: Plan | string | null | undefined, requiredPlan: Plan): boolean {
  const plan = (userPlan as Plan) ?? "free";
  return (PLAN_HIERARCHY[plan] ?? 0) >= PLAN_HIERARCHY[requiredPlan];
}

export function getPlanLimits(plan: Plan | string | null | undefined): PlanFeatureLimits {
  return PLAN_LIMITS[(plan as Plan) ?? "free"] ?? PLAN_LIMITS.free;
}

/** Returns the effective client limit — prefers PLAN_LIMITS, falls back to plans.ts clientsLimit. */
export function getClientLimit(planId: string | null | undefined): number {
  const limits = getPlanLimits(planId);
  if (limits.clients !== undefined) return limits.clients;
  return getPlan(planId)?.clientsLimit ?? 1;
}

/**
 * Returns the set of platform families the plan allows, or null when the
 * plan allows all families (platforms >= number of known families).
 */
export function allowedPlatformFamilies(
  plan: Plan | string | null | undefined
): Set<PlatformFamily> | null {
  const limit = getPlanLimits(plan).platforms;
  const all: PlatformFamily[] = ["meta", "google", "ga4", "tiktok"];
  if (limit >= all.length) return null;
  // Free tier: Meta only.
  if ((PLAN_HIERARCHY[(plan as Plan) ?? "free"] ?? 0) === 0) {
    return new Set(["meta"]);
  }
  return new Set(all.slice(0, limit));
}
