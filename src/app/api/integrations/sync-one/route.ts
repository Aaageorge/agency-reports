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

  try {
    // Race the sync against a 55s ceiling (Vercel Hobby kills at 60s).
    // The sync keeps running server-side if it loses the race; any stuck
    // 'running' sync_run is closed as timed-out by the next attempt.
    const result = await Promise.race([
      syncIntegration(supabase, integration as SyncableIntegration),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Sync timeout")), 55_000)
      ),
    ]);
    return NextResponse.json(
      { success: !result.error, ...result },
      { status: result.error && !result.expired ? 502 : 200 }
    );
  } catch (e) {
    return NextResponse.json(
      { success: false, rowsWritten: 0, error: e instanceof Error ? e.message : "Sync failed" },
      { status: 504 }
    );
  }
}
