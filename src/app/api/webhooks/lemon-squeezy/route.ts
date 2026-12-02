import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function verifySignature(rawBody: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-signature");
  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  const eventName: string = payload.meta?.event_name ?? "";
  const attrs = payload.data?.attributes ?? {};
  const custom = attrs.checkout_data?.custom ?? {};
  const agencyId = custom.agency_id as string | undefined;

  if (!agencyId) {
    return NextResponse.json({ received: true });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    return NextResponse.json({ error: "Service role key not configured" }, { status: 503 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceKey,
    { auth: { persistSession: false } }
  );

  let status: string | null = null;
  let plan: string | null = null;

  if (eventName.startsWith("subscription_")) {
    const variantId = String(attrs.variant_id ?? "");
    const variantMap: Record<string, string> = {
      [process.env.LEMON_SQUEEZY_VARIANT_STARTER ?? ""]: "starter",
      [process.env.LEMON_SQUEEZY_VARIANT_PRO ?? ""]: "pro",
      [process.env.LEMON_SQUEEZY_VARIANT_AGENCY ?? ""]: "agency",
    };
    plan = variantMap[variantId] ?? null;

    if (["subscription_created", "subscription_updated", "subscription_resumed"].includes(eventName)) {
      status = attrs.status === "on_trial" ? "trialing" : "active";
    } else if (eventName === "subscription_cancelled" || eventName === "subscription_expired") {
      status = "cancelled";
    } else if (eventName === "subscription_paused") {
      status = "past_due";
    } else if (eventName === "subscription_payment_failed") {
      status = "past_due";
    }
  }

  if (status) {
    await supabase.from("subscriptions").upsert(
      {
        agency_id: agencyId,
        lemon_subscription_id: payload.data?.id ? String(payload.data.id) : null,
        lemon_customer_id: attrs.customer_id ? String(attrs.customer_id) : null,
        plan,
        status,
        current_period_end: attrs.ends_at ?? attrs.renews_at ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "agency_id" }
    );
  }

  return NextResponse.json({ received: true });
}
