import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { parseBody, createClientBody } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { getAgencyContext, canWrite } from "@/lib/team";

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "client"}-${suffix}`;
}

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Team members: viewers are read-only. Admins may create clients inside
  // the owner's agency (RLS policy clients_admin_insert).
  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }
  const agencyId = teamCtx.agencyId;

  const parsed = await parseBody(request, createClientBody);
  if (!parsed.ok) return parsed.response;
  const { name, template_id, template_sections } = parsed.data;

  // Abuse-blocked accounts (3+ signups on one device) can't consume slots.
  const { data: profile } = await supabase
    .from("profiles")
    .select("abuse_blocked")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.abuse_blocked) {
    return NextResponse.json(
      { error: "This account has been flagged for review. Please contact support." },
      { status: 403 }
    );
  }

  // Enforce plan client limit via consumed_client_slots — soft-deleted
  // clients keep their slot, so the counter (not the row count) is truth.
  // Members read the OWNER's subscription via service role.
  const subClient = teamCtx.isOwner ? supabase : createServiceClient();
  const { data: subscription } = await subClient
    .from("subscriptions")
    .select("plan, status, consumed_client_slots")
    .eq("agency_id", agencyId)
    .maybeSingle();
  const { getPlan } = await import("@/lib/plans");
  const { getClientLimit, effectivePlanId } = await import("@/lib/plan-access");
  const effectivePlan = effectivePlanId(subscription);
  const plan = getPlan(effectivePlan) ?? getPlan("free")!;
  const clientLimit = getClientLimit(effectivePlan);

  let consumed = subscription?.consumed_client_slots ?? null;
  if (consumed === null) {
    // Legacy row without the counter — fall back to live client count.
    const { count } = await subClient
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("agency_id", agencyId);
    consumed = count ?? 0;
  }

  if (consumed >= clientLimit) {
    const upgradeTo = plan.id === "free" ? "Pro" : plan.id === "pro" ? "Agency" : null;
    return NextResponse.json(
      {
        error: upgradeTo
          ? `Your ${plan.name} plan allows ${clientLimit} client${clientLimit === 1 ? "" : "s"}. Upgrade to ${upgradeTo} to add more clients.`
          : `Your ${plan.name} plan has reached its client limit.`,
      },
      { status: 403 }
    );
  }

  const { data: client, error } = await supabase
    .from("clients")
    .insert({
      agency_id: agencyId,
      name: name.trim(),
      slug: slugify(name),
      primary_color: "#1e40af",
      secondary_color: "#64748b",
      is_published: false,
      template_id: typeof template_id === "string" ? template_id : null,
      template_sections: Array.isArray(template_sections) ? template_sections : null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Consume a client slot — never decremented on soft delete.
  const db = createServiceClient();
  if (subscription) {
    const { error: slotError } = await db
      .from("subscriptions")
      .update({ consumed_client_slots: consumed + 1 })
      .eq("agency_id", agencyId);
    if (slotError) {
      console.error("[clients] slot increment failed:", slotError.message);
    }
  } else {
    // No subscription row yet (legacy account) — create a free one.
    const { error: subError } = await db.from("subscriptions").insert({
      agency_id: agencyId,
      plan: "free",
      status: "active",
      consumed_client_slots: consumed + 1,
    });
    if (subError) {
      console.error("[clients] subscription bootstrap failed:", subError.message);
    }
  }

  await db.from("client_audit_log").insert({
    agency_id: agencyId,
    client_id: client.id,
    action: "client_created",
    actor_id: user.id,
    details: { name: client.name, plan: plan.id },
  });
  void logAudit({
    actorId: user.id,
    actorEmail: user.email ?? null,
    action: "client_created",
    targetType: "client",
    targetId: client.id,
    details: { name: client.name },
    request,
  });

  return NextResponse.json({ client }, { status: 201 });
}
