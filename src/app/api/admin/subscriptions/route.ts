import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const bodySchema = z.object({
  agencyId: z.string().uuid(),
  action: z.enum(["extend_trial", "cancel"]),
});

// POST /api/admin/subscriptions { agencyId, action: "extend_trial" | "cancel" }
export async function POST(request: Request) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { agencyId, action } = parsed.data;
    const db = adminDb();

    const { data: sub } = await db
      .from("subscriptions")
      .select("agency_id, plan, status, current_period_end, stripe_subscription_id")
      .eq("agency_id", agencyId)
      .maybeSingle();
    if (!sub) return NextResponse.json({ error: "Subscription not found" }, { status: 404 });

    const now = new Date();
    let update: Record<string, unknown>;

    if (action === "extend_trial") {
      const base = sub.current_period_end
        ? new Date(sub.current_period_end as string)
        : now;
      const newEnd = new Date(Math.max(base.getTime(), now.getTime()) + 14 * 86400_000);
      update = {
        status: "trialing",
        current_period_end: newEnd.toISOString(),
        updated_at: now.toISOString(),
      };

      // Best-effort Stripe sync
      const secretKey = process.env.STRIPE_SECRET_KEY;
      const stripeSubId = sub.stripe_subscription_id as string | null;
      if (secretKey && stripeSubId) {
        try {
          const stripe = new Stripe(secretKey);
          await stripe.subscriptions.update(stripeSubId, {
            trial_end: Math.floor(newEnd.getTime() / 1000),
          });
        } catch (e) {
          console.error("[admin] stripe trial extend failed:", e);
        }
      }
    } else {
      update = {
        status: "cancelled",
        current_period_end: now.toISOString(),
        updated_at: now.toISOString(),
      };
      const secretKey = process.env.STRIPE_SECRET_KEY;
      const stripeSubId = sub.stripe_subscription_id as string | null;
      if (secretKey && stripeSubId) {
        try {
          const stripe = new Stripe(secretKey);
          await stripe.subscriptions.cancel(stripeSubId);
        } catch (e) {
          console.error("[admin] stripe cancel failed:", e);
        }
      }
    }

    const { error } = await db.from("subscriptions").update(update).eq("agency_id", agencyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: action === "extend_trial" ? "trial_extended" : "subscription_cancelled",
      targetType: "subscription",
      targetId: agencyId,
      details: { plan: sub.plan, status: update.status },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
