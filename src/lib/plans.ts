export type PlanId = "free" | "starter" | "pro" | "agency";
export type SubscriptionStatus = "active" | "past_due" | "cancelled" | "trialing" | "none";

export interface Plan {
  id: PlanId;
  name: string;
  price: number;
  description: string;
  features: string[];
  disabledFeatures?: string[];
  clientsLimit: number;
  highlighted?: boolean;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    description: "Free forever — perfect for trying it with your first clients",
    clientsLimit: 3,
    features: [
      "Up to 3 clients",
      "Manual CSV import",
      "Basic reports",
      "Live dashboard sharing",
      "PDF export",
    ],
    disabledFeatures: [
      "Daily auto-sync",
      "White-label branding",
      "Priority support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 29,
    description: "For growing agencies",
    clientsLimit: 10,
    features: [
      "Up to 10 clients",
      "Daily auto-sync (Meta, GA4, FB, IG)",
      "PDF export",
      "Live dashboard sharing",
      "Basic templates",
      "Email support (< 24h response)",
    ],
    disabledFeatures: [
      "White-label branding",
      "Team members",
      "API access",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    price: 49,
    description: "For agencies that live on client reporting",
    clientsLimit: 999,
    highlighted: true,
    features: [
      "Unlimited clients",
      "Daily auto-sync (Meta, GA4, FB, IG)",
      "White-label PDFs (your logo, your colors)",
      "Priority support (< 4h response)",
      "Advanced templates",
      "Team members (up to 5)",
      "API access",
    ],
  },
];

export const PAID_PLANS = PLANS.filter((p) => p.id !== "free");

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}
