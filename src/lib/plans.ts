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
    description: "Try AgencyReports with your first client",
    clientsLimit: 1,
    features: [
      "1 client report",
      "Basic analytics",
      "Custom logo & colors",
      "Public report link",
      "Community support",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    price: 29,
    description: "Perfect for freelancers and small agencies",
    clientsLimit: 3,
    features: [
      "Up to 3 client reports",
      "CSV / Excel data import",
      "Custom logo & colors",
      "Public report links",
      "Email support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 79,
    description: "For growing agencies that need more power",
    clientsLimit: 10,
    highlighted: true,
    features: [
      "Up to 10 client reports",
      "Google Analytics + Meta Ads exports",
      "CSV / Excel import",
      "Priority support",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    price: 199,
    description: "Unlimited scale for large agencies",
    clientsLimit: 999,
    features: [
      "Unlimited client reports",
      "Unlimited data imports",
      "White-label domain",
      "Team seats & roles",
      "Dedicated account manager",
    ],
  },
];

export const PAID_PLANS = PLANS.filter((p) => p.id !== "free");

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}
