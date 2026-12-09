import type { PlanId } from "@/lib/plans";
import { getPlan } from "@/lib/plans";

export type Plan = PlanId;

export const PLAN_HIERARCHY: Record<Plan, number> = {
  free: 0,
  starter: 1,
  pro: 2,
  agency: 3,
};

export interface PlanFeatureLimits {
  clients: number;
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
    pages: 5,
    templates: 1,
    aiInsights: false,
    whiteLabel: false,
    team: 1,
    api: false,
    scheduledReports: false,
    alerts: false,
  },
  starter: {
    clients: 3,
    pages: 20,
    templates: 5,
    aiInsights: false,
    whiteLabel: false,
    team: 1,
    api: false,
    scheduledReports: false,
    alerts: false,
  },
  pro: {
    clients: 10,
    pages: Infinity,
    templates: 20,
    aiInsights: true,
    whiteLabel: "partial",
    team: 3,
    api: true,
    scheduledReports: true,
    alerts: true,
  },
  agency: {
    clients: Infinity,
    pages: Infinity,
    templates: Infinity,
    aiInsights: true,
    whiteLabel: "full",
    team: 10,
    api: true,
    scheduledReports: true,
    alerts: true,
  },
};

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
