import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { getAdminSubscriptions } from "@/lib/admin-queries";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

// GET /api/admin-panel/subscriptions — all subscriptions with owner email
export async function GET() {
  try {
    await requireAdminOrThrow();
    const subscriptions = await getAdminSubscriptions();
    return NextResponse.json({ subscriptions });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

const postSchema = z.object({
  agency_id: z.string().uuid(),
  plan: z.enum(["free", "pro", "agency"]).optional(),
  status: z.enum(["active", "trialing", "past_due", "cancelled", "inactive"]).optional(),
  current_period_end: z.string().datetime({ offset: true }).nullable().optional(),
});

// POST /api/admin-panel/subscriptions — direct DB override (support tool).
// Does NOT touch Stripe — use for comping/fixing records; Stripe remains
// source of truth for billing and will overwrite on next webhook.
export async function POST(request: Request) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { agency_id, plan, status, current_period_end } = parsed.data;

    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (plan !== undefined) update.plan = plan;
    if (status !== undefined) update.status = status;
    if (current_period_end !== undefined) update.current_period_end = current_period_end;
    if (Object.keys(update).length === 1) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const db = adminDb();
    const { data, error } = await db
      .from("subscriptions")
      .update(update)
      .eq("agency_id", agency_id)
      .select("agency_id, plan, status")
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Subscription not found" }, { status: 404 });

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: "subscription_change",
      targetType: "subscription",
      targetId: agency_id,
      details: { plan: data.plan, status: data.status, override: update },
      request,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
