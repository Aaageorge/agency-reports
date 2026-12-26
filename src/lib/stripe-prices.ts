// Stripe price IDs for the current pricing model.
// Env vars (NEXT_PUBLIC_STRIPE_PRICE_*) take precedence when set — these are
// the production defaults so checkout works even if an env var is missing.
export const STRIPE_PRICES = {
  pro: {
    monthly: "price_1UqmeyDaVOayrUaWkcWlobcv", // $49.00/mo
    annual: "price_1UqmjSDaVOayrUaWnZv65J1N", // $470.40/yr
  },
  agency: {
    monthly: "price_1UqmgSDaVOayrUaW1rnciG1r", // $79.00/mo
    annual: "price_1UqmhMDaVOayrUaWL1Jcvw2t", // $758.40/yr
  },
} as const;

export type PaidPlanId = keyof typeof STRIPE_PRICES;
export type BillingInterval = "month" | "year";

const ENV_PRICE: Record<string, string | undefined> = {
  "pro:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO,
  "pro:year": process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_ANNUAL,
  "agency:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_AGENCY,
  "agency:year": process.env.NEXT_PUBLIC_STRIPE_PRICE_AGENCY_ANNUAL,
  "starter:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER,
  "starter:year": process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_ANNUAL,
};

export function priceIdFor(plan: string, interval: BillingInterval): string | null {
  const env = ENV_PRICE[`${plan}:${interval}`];
  if (env) return env;
  const defaults = STRIPE_PRICES[plan as PaidPlanId];
  if (!defaults) return null;
  return interval === "year" ? defaults.annual : defaults.monthly;
}

export function planForPriceId(priceId: string): string | null {
  if (!priceId) return null;
  for (const [plan, intervals] of Object.entries(STRIPE_PRICES)) {
    if (intervals.monthly === priceId) return plan;
    if (intervals.annual === priceId) return plan;
  }
  for (const [key, envId] of Object.entries(ENV_PRICE)) {
    if (envId && envId === priceId) return key.split(":")[0];
  }
  return null;
}
