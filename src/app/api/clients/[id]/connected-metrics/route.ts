import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// GET /api/clients/[id]/connected-metrics?days=30
// Returns sanitized per-integration daily metrics for the dashboard panel.
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("id", params.id)
    .eq("agency_id", user.id)
    .maybeSingle();
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const days = Math.min(90, Math.max(7, parseInt(new URL(request.url).searchParams.get("days") ?? "30", 10) || 30));
  const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const { data: integrations } = await supabase
    .from("integrations")
    .select("id, platform, external_id, account_name, status, client_id, token_expires_at, updated_at")
    .eq("client_id", params.id)
    .order("created_at", { ascending: true });

  const ids = (integrations ?? []).map((i) => i.id);
  const { data: metrics } = ids.length
    ? await supabase
        .from("integration_metrics_daily")
        .select("integration_id, date, metrics")
        .in("integration_id", ids)
        .gte("date", since)
        .order("date", { ascending: true })
    : { data: [] };

  const { data: runs } = ids.length
    ? await supabase
        .from("sync_runs")
        .select("integration_id, status, error, finished_at, started_at, rows_written")
        .in("integration_id", ids)
        .order("started_at", { ascending: false })
    : { data: [] };

  const lastRun = new Map<string, Record<string, unknown>>();
  for (const r of runs ?? []) {
    if (!lastRun.has(r.integration_id)) lastRun.set(r.integration_id, r);
  }

  const seriesByIntegration = new Map<string, { date: string; metrics: Record<string, number> }[]>();
  for (const m of metrics ?? []) {
    const list = seriesByIntegration.get(m.integration_id) ?? [];
    list.push({ date: m.date, metrics: (m.metrics ?? {}) as Record<string, number> });
    seriesByIntegration.set(m.integration_id, list);
  }

  return NextResponse.json({
    integrations: (integrations ?? []).map((i) => ({
      ...i,
      days: seriesByIntegration.get(i.id) ?? [],
      lastSync: lastRun.get(i.id) ?? null,
    })),
  });
}
