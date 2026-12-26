import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";
import { rateLimit, apiLimiter } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { parseBody, checkoutBody } from "@/lib/validation";

const FREE_PLAN = "free";

const PRICE_ENV: Record<string, string | undefined> = {
  "pro:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO,
  "agency:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_AGENCY,
  "starter:month": process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER,
  "pro:year": process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_ANNUAL,
  "agency:year": process.env.NEXT_PUBLIC_STRIPE_PRICE_AGENCY_ANNUAL,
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

  const parsed = await parseBody(request, checkoutBody);
  if (!parsed.ok) return parsed.response;
  const { plan, interval = "month" } = parsed.data;
  if (plan === FREE_PLAN) {
    return NextResponse.json({ error: "The Free plan does not require checkout" }, { status: 400 });
  }
  if (!PLANS.some((p) => p.id === plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const priceId = PRICE_ENV[`${plan}:${interval}`];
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
  const { data: profile } = await supabase
    .from("profiles")
    .select("agency_name")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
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
