import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { logAudit } from "@/lib/audit";
import { planForPriceId } from "@/lib/stripe-prices";

const PRICE_PLAN: Record<string, string> = {
  [process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER ?? ""]: "starter",
  [process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO ?? ""]: "pro",
  [process.env.NEXT_PUBLIC_STRIPE_PRICE_AGENCY ?? ""]: "agency",
  [process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_ANNUAL ?? ""]: "starter",
  [process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_ANNUAL ?? ""]: "pro",
  [process.env.NEXT_PUBLIC_STRIPE_PRICE_AGENCY_ANNUAL ?? ""]: "agency",
};

function planForPrice(priceId: string): string | null {
  return PRICE_PLAN[priceId] ?? planForPriceId(priceId);
}

// Diagnostic: surface webhook-secret configuration problems in Vercel logs.
// Logs only the prefix + length — never the full secret.
function logWebhookSecretConfig() {
  const s = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET is NOT SET");
  } else if (!s.startsWith("whsec_")) {
    console.error(
      `[webhook] STRIPE_WEBHOOK_SECRET does not start with 'whsec_' (len=${s.length}) — check Vercel env vars`
    );
  } else {
    console.log(`[webhook] STRIPE_WEBHOOK_SECRET configured (${s.slice(0, 10)}…, len=${s.length})`);
  }
}
logWebhookSecretConfig();

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secretKey || !webhookSecret || !serviceKey) {
    return NextResponse.json({ error: "Billing webhook not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const stripe = new Stripe(secretKey);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (e) {
    console.error(
      "[webhook] signature verification failed — STRIPE_WEBHOOK_SECRET in Vercel likely doesn't match the Stripe endpoint's signing secret",
      { error: e instanceof Error ? e.message : String(e) }
    );
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { persistSession: false },
  });

  async function upsertSubscription(agencyId: string, fields: Record<string, unknown>) {
    const { error } = await supabase.from("subscriptions").upsert(
      { agency_id: agencyId, updated_at: new Date().toISOString(), ...fields },
      { onConflict: "agency_id" }
    );
    if (error) {
      // Returning 500 makes Stripe retry — silent data loss is worse.
      console.error("[webhook] subscription upsert failed", {
        agencyId,
        event: event.type,
        error: error.message,
      });
      throw new Error(`Subscription upsert failed: ${error.message}`);
    }
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const agencyId = session.client_reference_id ?? session.metadata?.agency_id;
      const subId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
      if (!agencyId || !subId) break;

      let sub: Stripe.Subscription;
      try {
        sub = await stripe.subscriptions.retrieve(subId);
      } catch {
        break;
      }
      const priceId = sub.items.data[0]?.price?.id ?? "";
      const price = sub.items.data[0]?.price;
      await upsertSubscription(agencyId, {
        plan: planForPrice(priceId) ?? session.metadata?.plan ?? "starter",
        status: sub.status === "trialing" ? "trialing" : "active",
        stripe_customer_id: customerId ?? null,
        stripe_subscription_id: subId,
        stripe_price_id: priceId || null,
        billing_interval: price?.recurring?.interval === "year" ? "year" : "month",
        cancel_at_period_end: sub.cancel_at_period_end ?? false,
        current_period_end: new Date(
          (sub.items.data[0]?.current_period_end ?? 0) * 1000
        ).toISOString(),
      });
      await logAudit({
        actorId: agencyId,
        actorEmail: session.customer_email ?? session.customer_details?.email ?? null,
        action: "subscription_created",
        targetType: "subscription",
        targetId: subId,
        details: {
          plan: session.metadata?.plan ?? planForPrice(priceId),
          amount: session.amount_total,
          currency: session.currency,
        },
        request,
      });
      break;
    }

    case "customer.subscription.updated":
    case "customer.subscription.created": {
      const sub = event.data.object as Stripe.Subscription;
      const agencyId = sub.metadata?.agency_id;
      if (!agencyId) break;
      const priceId = sub.items.data[0]?.price?.id ?? "";
      const price = sub.items.data[0]?.price;
      await upsertSubscription(agencyId, {
        plan: planForPrice(priceId) ?? sub.metadata?.plan,
        status: sub.status === "active" || sub.status === "trialing" ? sub.status : "past_due",
        stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
        stripe_subscription_id: sub.id,
        stripe_price_id: priceId || null,
        billing_interval: price?.recurring?.interval === "year" ? "year" : "month",
        cancel_at_period_end: sub.cancel_at_period_end ?? false,
        current_period_end: new Date(
          (sub.items.data[0]?.current_period_end ?? 0) * 1000
        ).toISOString(),
      });
      await logAudit({
        actorId: agencyId,
        action: "subscription_updated",
        targetType: "subscription",
        targetId: sub.id,
        details: {
          status: sub.status,
          plan: sub.metadata?.plan ?? planForPrice(priceId),
        },
        request,
      });
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const agencyId = sub.metadata?.agency_id;
      if (!agencyId) break;
      await upsertSubscription(agencyId, {
        status: "cancelled",
        cancel_at_period_end: false,
      });
      await logAudit({
        actorId: agencyId,
        action: "subscription_cancelled",
        targetType: "subscription",
        targetId: sub.id,
        details: { status: sub.status },
        request,
      });
      break;
    }

    case "invoice.payment_succeeded": {
      const invoice = event.data.object as Stripe.Invoice;
      const subRef = invoice.parent?.subscription_details?.subscription;
      const subId = typeof subRef === "string" ? subRef : subRef?.id;
      if (!subId) break;
      let sub: Stripe.Subscription;
      try {
        sub = await stripe.subscriptions.retrieve(subId);
      } catch {
        // Subscription gone from Stripe (or test id) — nothing to sync.
        break;
      }
      const agencyId = sub.metadata?.agency_id;
      if (!agencyId) break;
      // Successful payment clears past_due and refreshes the period end.
      await upsertSubscription(agencyId, {
        status: sub.status === "trialing" ? "trialing" : "active",
        current_period_end: invoice.period_end
          ? new Date(invoice.period_end * 1000).toISOString()
          : undefined,
      });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const subRef = invoice.parent?.subscription_details?.subscription;
      const subId = typeof subRef === "string" ? subRef : subRef?.id;
      if (!subId) break;
      let sub: Stripe.Subscription;
      try {
        sub = await stripe.subscriptions.retrieve(subId);
      } catch {
        break;
      }
      const agencyId = sub.metadata?.agency_id;
      if (!agencyId) break;
      await upsertSubscription(agencyId, { status: "past_due" });

      // Dunning email — tell the user their card failed and how to fix it.
      // Stripe auto-retries the invoice (Smart Retries, ~3 attempts over
      // ~1-2 weeks); after final failure Stripe cancels the subscription
      // and customer.subscription.deleted downgrades them to Free.
      try {
        const { data: authUser } = await supabase.auth.admin.getUserById(agencyId);
        const email = authUser?.user?.email;
        if (email) {
          const { sendEmail } = await import("@/lib/email");
          const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://agency-reports.vercel.app";
          await sendEmail({
            to: email,
            subject: "Payment failed — please update your card",
            html: `
              <h2>We couldn't process your payment</h2>
              <p>Your latest invoice of <strong>${(invoice.amount_due / 100).toFixed(2)} ${invoice.currency.toUpperCase()}</strong> could not be charged.</p>
              <p>Stripe will automatically retry the payment over the next few days. To avoid interruption, please update your payment method:</p>
              <p><a href="${appUrl}/billing" style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none">Update payment method</a></p>
              <p>If all retries fail, your subscription will be cancelled and your account moved to the Free plan.</p>
            `,
            text: `We couldn't process your payment of ${(invoice.amount_due / 100).toFixed(2)} ${invoice.currency.toUpperCase()}. Update your card at ${appUrl}/billing — Stripe retries automatically; if all retries fail your plan moves to Free.`,
          });
        }
      } catch (e) {
        console.error("[webhook] dunning email failed", {
          agencyId,
          error: e instanceof Error ? e.message : String(e),
        });
      }

      await logAudit({
        actorId: agencyId,
        action: "payment_failed",
        targetType: "invoice",
        targetId: invoice.id ?? null,
        details: {
          subscription: subId,
          amount_due: invoice.amount_due,
          currency: invoice.currency,
        },
        request,
      });
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true });
}
