import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncGa4, type Ga4ServiceAccount } from "@/lib/ga4";
import { syncMeta } from "@/lib/meta";

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", params.id)
    .eq("agency_id", user.id)
    .maybeSingle();

  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const errors: string[] = [];
  const dailyRows = new Map<
    string,
    {
      sessions: number;
      users: number;
      pageviews: number;
      conversions: number;
      revenue: number;
      spend: number;
    }
  >();
  const breakdownRows: {
    client_id: string;
    date: string;
    kind: "source" | "page";
    name: string;
    value: number;
  }[] = [];

  const ensureDay = (date: string) => {
    if (!dailyRows.has(date)) {
      dailyRows.set(date, { sessions: 0, users: 0, pageviews: 0, conversions: 0, revenue: 0, spend: 0 });
    }
    return dailyRows.get(date)!;
  };

  // ---- GA4 ----
  if (client.ga4_property_id && client.ga4_service_account) {
    try {
      const sa = client.ga4_service_account as Ga4ServiceAccount;
      const result = await syncGa4(client.ga4_property_id, sa);
      result.daily.forEach((m, date) => {
        Object.assign(ensureDay(date), {
          sessions: m.sessions,
          users: m.users,
          pageviews: m.pageviews,
          conversions: m.conversions,
          revenue: m.revenue,
        });
      });
      for (const s of result.sources) {
        breakdownRows.push({ client_id: client.id, date: s.date, kind: "source", name: s.name, value: s.value });
      }
      for (const p of result.pages) {
        breakdownRows.push({ client_id: client.id, date: p.date, kind: "page", name: p.name, value: p.value });
      }
    } catch (e) {
      errors.push(`GA4: ${e instanceof Error ? e.message : "sync failed"}`);
    }
  }

  // ---- Meta ----
  if (client.meta_ad_account_id && client.meta_access_token) {
    try {
      const result = await syncMeta(client.meta_ad_account_id, client.meta_access_token);
      result.daily.forEach((m, date) => {
        const day = ensureDay(date);
        day.spend = m.spend;
        // Only use Meta conversions/revenue when GA4 has no data for that date
        if (day.conversions === 0) day.conversions = m.conversions;
        if (day.revenue === 0) day.revenue = m.revenue;
      });
    } catch (e) {
      errors.push(`Meta: ${e instanceof Error ? e.message : "sync failed"}`);
    }
  }

  // No integrations configured at all — nothing to sync, not an error
  if (!client.ga4_property_id && !client.meta_ad_account_id) {
    const { count } = await supabase
      .from("metrics_daily")
      .select("id", { count: "exact", head: true })
      .eq("client_id", client.id);

    return NextResponse.json({
      synced: { days: 0, breakdownRows: 0, ga4: false, meta: false },
      warnings: [],
      notice:
        (count ?? 0) > 0
          ? `No integrations connected — the report uses your imported data (${count} days in metrics_daily). Connect GA4 or Meta to auto-sync.`
          : "No integrations connected — import a CSV file or connect GA4/Meta to start syncing data.",
      existingRows: count ?? 0,
    });
  }

  if (dailyRows.size === 0 && breakdownRows.length === 0) {
    // No new data from integrations — check whether imported CSV data already exists
    const { count } = await supabase
      .from("metrics_daily")
      .select("id", { count: "exact", head: true })
      .eq("client_id", client.id);

    if ((count ?? 0) > 0) {
      return NextResponse.json({
        synced: {
          days: 0,
          breakdownRows: 0,
          ga4: !!client.ga4_property_id,
          meta: !!client.meta_ad_account_id,
        },
        warnings: errors,
        notice: `No new data from integrations — the report uses your imported data (${count} days in metrics_daily).`,
        existingRows: count,
      });
    }

    return NextResponse.json(
      { error: errors.length ? errors.join("; ") : "No integrations configured or no data returned" },
      { status: 400 }
    );
  }

  const { error: dailyError } = await supabase.from("metrics_daily").upsert(
    Array.from(dailyRows.entries()).map(([date, m]) => ({
      client_id: client.id,
      agency_id: client.agency_id,
      date,
      ...m,
    })),
    { onConflict: "client_id,date" }
  );
  if (dailyError) {
    return NextResponse.json({ error: `DB write failed: ${dailyError.message}` }, { status: 500 });
  }

  if (breakdownRows.length > 0) {
    const { error: breakdownError } = await supabase
      .from("metrics_breakdown")
      .upsert(
        breakdownRows.map((b) => ({ ...b, agency_id: client.agency_id })),
        { onConflict: "client_id,date,kind,name" }
      );
    if (breakdownError) {
      return NextResponse.json({ error: `DB write failed: ${breakdownError.message}` }, { status: 500 });
    }
  }

  return NextResponse.json({
    synced: {
      days: dailyRows.size,
      breakdownRows: breakdownRows.length,
      ga4: !!client.ga4_property_id,
      meta: !!client.meta_ad_account_id,
    },
    warnings: errors,
  });
}
