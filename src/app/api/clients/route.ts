import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

  const { name, template_id, template_sections } = await request.json();
  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Client name is required" }, { status: 400 });
  }

  // Enforce plan client limit
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan")
    .eq("agency_id", user.id)
    .maybeSingle();
  const { getPlan } = await import("@/lib/plans");
  const { getClientLimit } = await import("@/lib/plan-access");
  const plan = getPlan(subscription?.plan) ?? getPlan("free")!;
  const clientLimit = getClientLimit(subscription?.plan);

  const { count } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("agency_id", user.id);

  if ((count ?? 0) >= clientLimit) {
    return NextResponse.json(
      { error: `Your ${plan.name} plan allows up to ${clientLimit === Infinity ? "unlimited" : clientLimit} clients. Upgrade to add more.` },
      { status: 403 }
    );
  }

  const { data: client, error } = await supabase
    .from("clients")
    .insert({
      agency_id: user.id,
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

  return NextResponse.json({ client }, { status: 201 });
}
