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

  const { name } = await request.json();
  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Client name is required" }, { status: 400 });
  }

  // Enforce plan client limit
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan")
    .eq("agency_id", user.id)
    .maybeSingle();
  const { PLANS } = await import("@/lib/plans");
  const plan = PLANS.find((p) => p.id === subscription?.plan) ?? PLANS[0];

  const { count } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("agency_id", user.id);

  if ((count ?? 0) >= plan.clientsLimit) {
    return NextResponse.json(
      { error: `Your ${plan.name} plan allows up to ${plan.clientsLimit} clients. Upgrade to add more.` },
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
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ client }, { status: 201 });
}
