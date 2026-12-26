import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { v1Auth } from "@/lib/v1";

export const dynamic = "force-dynamic";

// GET /api/v1/clients/:id — client detail + connected accounts + metrics summary.
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const ctx = await v1Auth(request);
  if ("error" in ctx) return ctx.error;

  const supabase = createServiceClient();
  const { data: client, error } = await supabase
    .from("clients")
    .select("id, name, slug, is_published, logo_url, primary_color, secondary_color, created_at")
    .eq("id", params.id)
    .eq("agency_id", ctx.auth.agencyId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const { data: integrations } = await supabase
    .from("integrations")
    .select("id, platform, account_name, status, last_sync_at, last_sync_status")
    .eq("client_id", client.id);

  const { data: metrics } = await supabase
    .from("campaign_metrics_daily")
    .select("date, campaign_name, metrics")
    .eq("client_id", client.id)
    .order("date", { ascending: false })
    .limit(30);

  return NextResponse.json({
    client,
    integrations: integrations ?? [],
    metrics_last_30_days: metrics ?? [],
  });
}
