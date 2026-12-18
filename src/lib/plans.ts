export type PlanId = "free" | "starter" | "pro" | "agency";
export type SubscriptionStatus = "active" | "past_due" | "cancelled" | "trialing" | "none";

export interface Plan {
  id: PlanId;
  name: string;
  price: number;
  description: string;
  features: string[];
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
      "3 clients",
      "Manual data sync",
      "Basic reports",
      "Public report link",
      "Community support",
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
      "Daily auto-sync",
      "White-label PDFs",
      "Priority support",
      "Live dashboards",
    ],
  },
];

export const PAID_PLANS = PLANS.filter((p) => p.id !== "free");

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}
