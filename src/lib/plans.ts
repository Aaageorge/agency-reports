export type PlanId = "free" | "starter" | "pro" | "agency";
export type SubscriptionStatus = "active" | "past_due" | "cancelled" | "trialing" | "none";

export interface Plan {
  id: PlanId;
  name: string;
  price: number; // monthly USD
  annualPrice: number; // yearly USD (20% off monthly×12)
  description: string;
  features: string[];
  disabledFeatures?: string[];
  clientsLimit: number;
  highlighted?: boolean;
}

// Annual = monthly × 12 × 0.8 (20% discount).
export const ANNUAL_DISCOUNT = 0.8;

export function annualPrice(monthly: number): number {
  return Math.round(monthly * 12 * ANNUAL_DISCOUNT * 100) / 100;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    annualPrice: 0,
    description: "Free forever — perfect for trying it with your first client",
    clientsLimit: 1,
    features: [
      "1 client slot",
      "Meta Ads only",
      "Unlimited team members",
      "Basic reports",
      "PDF export",
    ],
    disabledFeatures: [
      "Daily auto-sync",
      "White-label branding",
      "API access",
      "Priority support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 49,
    annualPrice: annualPrice(49), // 470.40
    description: "For growing agencies",
    clientsLimit: 5,
    features: [
      "Up to 5 clients",
      "Meta Ads today — Google, GA4 & TikTok coming Q1 2027",
      "Unlimited team members",
      "White-label reports",
      "API access (100 req/hr)",
      "Daily auto-sync (Meta)",
      "PDF export",
      "Email support (< 24h response)",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    price: 79,
    annualPrice: annualPrice(79), // 758.40
    description: "For agencies that live on client reporting",
    clientsLimit: 20,
    highlighted: true,
    features: [
      "Up to 20 clients",
      "Meta Ads today — Google, GA4 & TikTok coming Q1 2027",
      "Unlimited team members",
      "White-label reports",
      "API access (1,000 req/hr)",
      "Daily auto-sync (Meta)",
      "Priority email support (< 4h response)",
      "Advanced templates",
      "Multi-format export (PDF, Word, PowerPoint)",
    ],
  },
];

export const PAID_PLANS = PLANS.filter((p) => p.id !== "free");

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}
