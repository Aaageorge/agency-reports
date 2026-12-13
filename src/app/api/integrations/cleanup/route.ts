import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

// POST /api/integrations/cleanup — close sync_runs stuck in 'running'.
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: integrations } = await supabase
    .from("integrations")
    .select("id")
    .eq("agency_id", user.id);
  const ids = (integrations ?? []).map((i) => i.id);
  if (!ids.length) return NextResponse.json({ closed: 0 });

  const service = createServiceClient();
  const cutoff = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data, error } = await service
    .from("sync_runs")
    .update({
      status: "error",
      error: "Auto-closed stuck sync",
      finished_at: new Date().toISOString(),
    })
    .in("integration_id", ids)
    .eq("status", "running")
    .lt("started_at", cutoff)
    .select("id");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ closed: data?.length ?? 0 });
}
