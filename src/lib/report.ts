import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicReportData } from "@/lib/types";
import { TEMPLATES } from "@/lib/templates";

interface MetricRow {
  date: string;
  sessions: number | null;
  users: number | null;
  pageviews: number | null;
  conversions: number | null;
  revenue: number | null;
  source?: string | null;
  page?: string | null;
}

export async function getPublicReportData(
  supabase: SupabaseClient,
  slug: string,
  templateIndex = 0
): Promise<PublicReportData | null> {
  const { data: client } = await supabase
    .from("clients")
    .select("id, name, slug, logo_url, primary_color, secondary_color, is_published, template_id, template_sections, templates_applied")
    .eq("slug", slug)
    .maybeSingle();

  if (!client || !client.is_published) return null;

  // Resolve which template this request targets:
  // index 0 = primary report (template_sections), index N>=1 = templates_applied[N-1]
  const applied = Array.isArray(client.templates_applied)
    ? (client.templates_applied as {
        template_id: string;
        template_sections: unknown[];
      }[])
    : [];
  let effectiveTemplateId = client.template_id ?? null;
  let effectiveSections = client.template_sections;
  if (templateIndex > 0) {
    const entry = applied[templateIndex - 1];
    if (!entry) return null;
    effectiveTemplateId = entry.template_id;
    effectiveSections = entry.template_sections as typeof client.template_sections;
  }

  // Fetch ALL metric rows for this client (no date-window filter —
  // the report shows whatever range exists in the data)
  const { data: rows } = await supabase
    .from("metrics_daily")
    .select("*")
    .eq("client_id", client.id)
    .order("date", { ascending: true });

  const metrics = (rows ?? []) as MetricRow[];

  // ---- Totals: sum across every row ----
  const totals = metrics.reduce(
    (acc, r) => ({
      sessions: acc.sessions + (r.sessions ?? 0),
      users: acc.users + (r.users ?? 0),
      pageviews: acc.pageviews + (r.pageviews ?? 0),
      conversions: acc.conversions + (r.conversions ?? 0),
      revenue: acc.revenue + Number(r.revenue ?? 0),
    }),
    { sessions: 0, users: 0, pageviews: 0, conversions: 0, revenue: 0 }
  );

  // ---- Traffic over time: one point per unique date (sorted ascending) ----
  const byDate = new Map<string, { sessions: number; users: number }>();
  for (const r of metrics) {
    const date = String(r.date).slice(0, 10);
    const point = byDate.get(date) ?? { sessions: 0, users: 0 };
    point.sessions += r.sessions ?? 0;
    point.users += r.users ?? 0;
    byDate.set(date, point);
  }
  const trafficOverTime = Array.from(byDate.entries())
    .map(([date, v]) => ({ date, sessions: v.sessions, users: v.users }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // ---- Traffic sources: group by `source` column, sum sessions ----
  const sourceMap = new Map<string, number>();
  const pageMap = new Map<string, number>();
  for (const r of metrics) {
    if (r.source) {
      const name = String(r.source).trim();
      if (name) sourceMap.set(name, (sourceMap.get(name) ?? 0) + (r.sessions ?? 0));
    }
    if (r.page) {
      const name = String(r.page).trim();
      const views = r.pageviews ?? r.sessions ?? 0;
      if (name) pageMap.set(name, (pageMap.get(name) ?? 0) + views);
    }
  }

  // Fallback: if the row-level source/page columns are empty, try metrics_breakdown
  let trafficSources = Array.from(sourceMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  let topPages = Array.from(pageMap.entries())
    .map(([name, views]) => ({ name, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  if (trafficSources.length === 0 || topPages.length === 0) {
    const [{ data: sources }, { data: pages }] = await Promise.all([
      supabase
        .from("metrics_breakdown")
        .select("name, value")
        .eq("client_id", client.id)
        .eq("kind", "source"),
      supabase
        .from("metrics_breakdown")
        .select("name, value")
        .eq("client_id", client.id)
        .eq("kind", "page"),
    ]);

    if (trafficSources.length === 0 && sources?.length) {
      const m = new Map<string, number>();
      for (const s of sources) m.set(s.name, (m.get(s.name) ?? 0) + s.value);
      trafficSources = Array.from(m.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);
    }
    if (topPages.length === 0 && pages?.length) {
      const m = new Map<string, number>();
      for (const p of pages) m.set(p.name, (m.get(p.name) ?? 0) + p.value);
      topPages = Array.from(m.entries())
        .map(([name, views]) => ({ name, views }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 8);
    }
  }

  const firstDate = metrics[0]?.date ? String(metrics[0].date).slice(0, 10) : null;
  const lastDate = metrics.length
    ? String(metrics[metrics.length - 1].date).slice(0, 10)
    : null;

  // ---- Connected accounts (OAuth integrations) ----
  const { data: integrationRows } = await supabase
    .from("integrations")
    .select("id, platform, account_name")
    .eq("client_id", client.id);

  let connectedAccounts:
    | { platform: string; name: string; days: { date: string; metrics: Record<string, number> }[] }[]
    | undefined;

  if (integrationRows && integrationRows.length > 0) {
    const { data: metricRows } = await supabase
      .from("integration_metrics_daily")
      .select("integration_id, date, metrics")
      .eq("client_id", client.id)
      .order("date", { ascending: false })
      .limit(5000);

    const byIntegration = new Map<
      string,
      { date: string; metrics: Record<string, number> }[]
    >();
    for (const row of metricRows ?? []) {
      const list = byIntegration.get(row.integration_id) ?? [];
      if (list.length < 120) {
        // rows arrive desc — unshift keeps ascending order, capped at 120 days
        list.unshift({
          date: String(row.date).slice(0, 10),
          metrics: (row.metrics ?? {}) as Record<string, number>,
        });
      }
      byIntegration.set(row.integration_id, list);
    }

    connectedAccounts = integrationRows
      .map((i) => ({
        platform: i.platform as string,
        name: (i.account_name as string | null) ?? "Connected account",
        days: byIntegration.get(i.id) ?? [],
      }))
      .filter((a) => a.days.length > 0);
    if (connectedAccounts.length === 0) connectedAccounts = undefined;
  }

  return {
    client: {
      name: client.name,
      slug: client.slug,
      logo_url: client.logo_url,
      primary_color: client.primary_color,
      secondary_color: client.secondary_color,
    },
    totals: {
      sessions: totals.sessions,
      users: totals.users,
      conversions: totals.conversions,
      revenue: totals.revenue,
      conversionRate:
        totals.sessions > 0 ? (totals.conversions / totals.sessions) * 100 : 0,
    },
    trafficOverTime,
    trafficSources,
    topPages,
    lastUpdated: new Date().toISOString(),
    ...(connectedAccounts ? { connectedAccounts } : {}),
    templateId: effectiveTemplateId ?? null,
    // list of report variants for the template switcher (only when >1)
    ...(applied.length > 0
      ? {
          templates: [
            {
              index: 0,
              id: client.template_id ?? null,
              name:
                TEMPLATES.find((t) => t.id === client.template_id)?.name ??
                "Main report",
            },
            ...applied.map((entry, i) => ({
              index: i + 1,
              id: entry.template_id,
              name:
                TEMPLATES.find((t) => t.id === entry.template_id)?.name ??
                "Custom report",
            })),
          ],
        }
      : {}),
    // expose range so the UI can label it correctly
    ...(firstDate && lastDate ? { dateRange: { from: firstDate, to: lastDate } } : {}),
    // custom template sections with authored content
    ...(Array.isArray(effectiveSections) && effectiveSections.length > 0
      ? {
          sections: (effectiveSections as {
            title: string;
            content?: string;
            order?: number;
            description?: string;
            metrics?: string[];
            charts?: string[];
            insights?: string[];
            summary?: string;
            keyFindings?: string[];
            recommendations?: string[];
          }[])
            .slice()
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((s) => ({
              title: s.title,
              content: s.content ?? "",
              description: s.description,
              metrics: s.metrics,
              charts: s.charts,
              insights: s.insights,
              summary: s.summary,
              keyFindings: s.keyFindings,
              recommendations: s.recommendations,
            }))
            .filter((s) => s.content.trim().length > 0),
        }
      : {}),
  } as PublicReportData & { dateRange?: { from: string; to: string } };
}
