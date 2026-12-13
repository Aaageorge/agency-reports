import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { syncIntegration, type SyncableIntegration } from "@/lib/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Vercel Cron calls this daily with `Authorization: Bearer ${CRON_SECRET}`.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data: integrations, error } = await supabase
    .from("integrations")
    .select("*")
    .eq("status", "active");
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results: { id: string; platform: string; rows: number; error?: string; expired?: boolean }[] = [];
  const queue = [...(integrations ?? [])];

  // Small concurrency pool — one failure never stops the rest.
  async function worker() {
    for (;;) {
      const integration = queue.shift();
      if (!integration) return;
      try {
        const r = await syncIntegration(supabase, integration as SyncableIntegration);
        results.push({
          id: integration.id,
          platform: integration.platform,
          rows: r.rowsWritten,
          error: r.error,
          expired: r.expired,
        });
      } catch (e) {
        results.push({
          id: integration.id,
          platform: integration.platform,
          rows: 0,
          error: e instanceof Error ? e.message : "sync failed",
        });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker));

  return NextResponse.json({
    synced: results.filter((r) => !r.error).length,
    failed: results.filter((r) => r.error).length,
    results,
  });
}
