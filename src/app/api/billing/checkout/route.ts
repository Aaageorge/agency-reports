import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";
import { priceIdFor } from "@/lib/stripe-prices";
import { rateLimit, apiLimiter } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { parseBody, checkoutBody } from "@/lib/validation";
import { getAgencyContext } from "@/lib/team";

const FREE_PLAN = "free";

const PRICE_ENV: Record<string, string | undefined> = {
  "starter:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER,
  "starter:year": process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_ANNUAL,
};

export async function POST(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Billing is owner-only — team members cannot start checkout.
  const ctx = await getAgencyContext(user.id);
  if (!ctx.isOwner) {
    return NextResponse.json({ error: "Only the workspace owner can manage billing" }, { status: 403 });
  }

  const parsed = await parseBody(request, checkoutBody);
  if (!parsed.ok) return parsed.response;
  const { plan, interval = "month" } = parsed.data;
  if (plan === FREE_PLAN) {
    return NextResponse.json({ error: "The Free plan does not require checkout" }, { status: 400 });
  }
  if (!PLANS.some((p) => p.id === plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const priceId = PRICE_ENV[`${plan}:${interval}`] ?? priceIdFor(plan, interval);
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!priceId || !secretKey) {
    return NextResponse.json(
      {
        error:
          interval === "year"
            ? "Annual billing is not configured yet. Set the *_ANNUAL Stripe price env vars, or choose monthly."
            : "Billing is not configured. Set Stripe environment variables.",
      },
      { status: 503 }
    );
  }

  const stripe = new Stripe(secretKey);

  // Existing paid subscriber switching plan/interval → update the Stripe
  // subscription in place with proration instead of a second checkout.
  const { data: subRow } = await supabase
    .from("subscriptions")
    .select("stripe_subscription_id, stripe_price_id, status")
    .eq("agency_id", user.id)
    .maybeSingle();

  if (
    subRow?.stripe_subscription_id &&
    ["active", "trialing", "past_due"].includes(subRow.status ?? "")
  ) {
    if (subRow.stripe_price_id === priceId) {
      return NextResponse.json({ ok: true, unchanged: true });
    }
    try {
      const stripeSub = await stripe.subscriptions.retrieve(subRow.stripe_subscription_id);
      const itemId = stripeSub.items.data[0]?.id;
      if (!itemId) throw new Error("Subscription has no items");
      await stripe.subscriptions.update(subRow.stripe_subscription_id, {
        items: [{ id: itemId, price: priceId }],
        proration_behavior: "create_prorations",
        metadata: { agency_id: user.id, plan, billing_interval: interval },
      });
      await logAudit({
        actorId: user.id,
        actorEmail: user.email ?? null,
        action: "subscription_plan_switch",
        targetType: "subscription",
        targetId: subRow.stripe_subscription_id,
        details: { plan, interval, proration: "create_prorations" },
        request,
      });
      // customer.subscription.updated webhook syncs plan/status to DB.
      return NextResponse.json({ switched: true });
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Plan switch failed" },
        { status: 502 }
      );
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("agency_name")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      client_reference_id: user.id,
      customer_email: user.email ?? undefined,
      metadata: { agency_id: user.id, agency_name: profile?.agency_name ?? "", plan, billing_interval: interval },
      subscription_data: {
        metadata: { agency_id: user.id, plan, billing_interval: interval },
      },
      success_url: `${appUrl}/billing?checkout=success`,
      cancel_url: `${appUrl}/billing?checkout=cancelled`,
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email ?? null,
      action: "checkout_initiated",
      targetType: "subscription",
      details: { plan },
      request,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to create checkout session" },
      { status: 502 }
    );
  }
}
