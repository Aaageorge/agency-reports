import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncIntegration, type SyncableIntegration } from "@/lib/sync";

export const maxDuration = 60;

const RATE_LIMIT_MS = 10 * 60 * 1000;

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { integrationId } = (await request.json()) as { integrationId?: string };
  if (!integrationId) {
    return NextResponse.json({ error: "integrationId is required" }, { status: 400 });
  }

  const { data: integration } = await supabase
    .from("integrations")
    .select("*")
    .eq("id", integrationId)
    .eq("agency_id", user.id)
    .maybeSingle();
  if (!integration) {
    return NextResponse.json({ error: "Integration not found" }, { status: 404 });
  }

  // Rate limit: max 1 sync per integration per 10 minutes
  const { data: recent } = await supabase
    .from("sync_runs")
    .select("started_at")
    .eq("integration_id", integrationId)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (recent?.started_at && Date.now() - new Date(recent.started_at).getTime() < RATE_LIMIT_MS) {
    return NextResponse.json(
      { error: "Synced recently — please wait a few minutes before syncing again" },
      { status: 429 }
    );
  }

  const result = await syncIntegration(supabase, integration as SyncableIntegration);
  return NextResponse.json(
    { success: !result.error, ...result },
    { status: result.error && !result.expired ? 502 : 200 }
  );
}
