import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const bodySchema = z.object({
  agencyId: z.string().uuid(),
  action: z.enum(["extend_trial", "cancel", "reactivate", "reset_slots"]),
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

    // reset_slots is a pure DB operation — handle before any Stripe call so
    // a Stripe outage can't block support overrides.
    if (action === "reset_slots") {
      const { count, error: countError } = await db
        .from("clients")
        .select("id", { count: "exact", head: true })
        .eq("agency_id", agencyId)
        .is("deleted_at", null);
      if (countError) {
        return NextResponse.json({ error: countError.message }, { status: 500 });
      }
      const { error: updateError } = await db
        .from("subscriptions")
        .update({ consumed_client_slots: count ?? 0, updated_at: new Date().toISOString() })
        .eq("agency_id", agencyId);
      if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 500 });
      }
      void logAudit({
        actorId: admin.id,
        actorEmail: admin.email ?? null,
        action: "client_slots_reset",
        targetType: "subscription",
        targetId: agencyId,
        details: { plan: sub.plan, consumed_client_slots: count ?? 0 },
      });
      return NextResponse.json({ ok: true, consumed_client_slots: count ?? 0 });
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;
    const stripeSubId = sub.stripe_subscription_id as string | null;
    const stripe = secretKey ? new Stripe(secretKey) : null;

    // Validate against Stripe BEFORE touching the DB — Stripe is the source of truth.
    let stripeSub: Stripe.Subscription | null = null;
    if (stripe && stripeSubId) {
      try {
        stripeSub = await stripe.subscriptions.retrieve(stripeSubId);
      } catch (e) {
        return NextResponse.json(
          { error: `Stripe lookup failed: ${e instanceof Error ? e.message : "unknown"}` },
          { status: 502 }
        );
      }
    }

    const now = new Date();
    let update: Record<string, unknown>;
    let auditAction: string;

    if (action === "extend_trial") {
      // Only meaningful for trials — never downgrade an active paid sub.
      if (sub.status !== "trialing") {
        return NextResponse.json(
          { error: "Extend trial is only available for trialing subscriptions" },
          { status: 400 }
        );
      }
      if (stripeSub && !["trialing", "active"].includes(stripeSub.status)) {
        return NextResponse.json(
          { error: `Stripe subscription is '${stripeSub.status}' — cannot extend` },
          { status: 400 }
        );
      }

      const base = sub.current_period_end
        ? new Date(sub.current_period_end as string)
        : now;
      const newEnd = new Date(Math.max(base.getTime(), now.getTime()) + 14 * 86400_000);

      // Update Stripe first; abort DB write if it fails.
      if (stripe && stripeSubId) {
        try {
          await stripe.subscriptions.update(stripeSubId, {
            trial_end: Math.floor(newEnd.getTime() / 1000),
          });
        } catch (e) {
          return NextResponse.json(
            { error: `Stripe update failed: ${e instanceof Error ? e.message : "unknown"}` },
            { status: 502 }
          );
        }
      }

      update = {
        status: "trialing",
        current_period_end: newEnd.toISOString(),
        updated_at: now.toISOString(),
      };
      auditAction = "trial_extended";
    } else if (action === "cancel") {
      // Stripe first — only mark DB cancelled if Stripe accepted (or no Stripe link).
      if (stripe && stripeSubId && stripeSub && stripeSub.status !== "canceled") {
        try {
          await stripe.subscriptions.cancel(stripeSubId);
        } catch (e) {
          return NextResponse.json(
            { error: `Stripe cancel failed: ${e instanceof Error ? e.message : "unknown"}` },
            { status: 502 }
          );
        }
      }

      update = {
        status: "cancelled",
        current_period_end: now.toISOString(),
        updated_at: now.toISOString(),
      };
      auditAction = "subscription_cancelled";
    } else {
      // reactivate — only possible if Stripe sub still exists and isn't fully canceled
      if (stripeSubId) {
        if (!stripeSub) {
          return NextResponse.json(
            { error: "Stripe subscription not found — cannot reactivate" },
            { status: 400 }
          );
        }
        if (stripeSub.status === "canceled") {
          return NextResponse.json(
            { error: "Stripe subscription is fully canceled — customer must re-subscribe" },
            { status: 400 }
          );
        }
        if (stripe && stripeSub.cancel_at_period_end) {
          try {
            await stripe.subscriptions.update(stripeSubId, { cancel_at_period_end: false });
          } catch (e) {
            return NextResponse.json(
              { error: `Stripe reactivate failed: ${e instanceof Error ? e.message : "unknown"}` },
              { status: 502 }
            );
          }
        }
        update = {
          status: stripeSub.status === "trialing" ? "trialing" : "active",
          current_period_end: stripeSub.items.data[0]?.current_period_end
            ? new Date(stripeSub.items.data[0].current_period_end * 1000).toISOString()
            : sub.current_period_end,
          updated_at: now.toISOString(),
        };
      } else {
        // No Stripe link — admin override back to previous paid state
        update = {
          status: "active",
          updated_at: now.toISOString(),
        };
      }
      auditAction = "subscription_reactivated";
    }

    const { error } = await db.from("subscriptions").update(update).eq("agency_id", agencyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: auditAction,
      targetType: "subscription",
      targetId: agencyId,
      details: { plan: sub.plan, status: update.status },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
