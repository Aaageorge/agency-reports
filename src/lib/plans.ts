export type PlanId = "starter" | "pro" | "agency";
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
    id: "starter",
    name: "Starter",
    price: 29,
    description: "Perfect for freelancers and small agencies",
    clientsLimit: 5,
    features: [
      "Up to 5 client reports",
      "Google Analytics integration",
      "Custom logo & colors",
      "Public report links",
      "Email support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 49,
    description: "For growing agencies that need more power",
    clientsLimit: 20,
    highlighted: true,
    features: [
      "Up to 20 client reports",
      "Google Analytics + Meta Ads",
      "Custom domain reports",
      "Scheduled PDF exports",
      "Priority support",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    price: 99,
    description: "Unlimited scale for large agencies",
    clientsLimit: 999,
    features: [
      "Unlimited client reports",
      "All integrations",
      "White-label domain",
      "Team seats & roles",
      "Dedicated account manager",
    ],
  },
];

export function getPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}
