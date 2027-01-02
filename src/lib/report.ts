import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicReportData } from "@/lib/types";
import { TEMPLATES } from "@/lib/templates";
import { createServiceClient } from "@/lib/supabase/service";

interface MetricRow {
  date: string;
  sessions: number | null;
  users: number | null;
  pageviews: number | null;
  conversions: number | null;
  revenue: number | null;
  spend?: number | null;
  source?: string | null;
  page?: string | null;
}

export async function getPublicReportData(
  supabase: SupabaseClient,
  slug: string,
  templateIndex = 0,
  days = 0
): Promise<PublicReportData | null> {
  const { data: client } = await supabase
    .from("clients")
    .select("id, agency_id, name, slug, logo_url, primary_color, secondary_color, is_published, template_id, template_sections, templates_applied")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (!client || !client.is_published) return null;

  // Agency name for the "prepared by" line — profiles aren't publicly
  // readable, so use the service client (this lib is server-only).
  let agencyName: string | null = null;
  if (client.agency_id) {
    try {
      const service = createServiceClient();
      const { data: prof } = await service
        .from("profiles")
        .select("agency_name")
        .eq("id", client.agency_id)
        .maybeSingle();
      agencyName = (prof?.agency_name as string | null) ?? null;
    } catch {
      agencyName = null;
    }
  }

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

  // Fetch ALL metric rows for this client. When days>0, restrict to the
  // trailing window (used by the ?days= selector on the report page).
  let metricsQuery = supabase
    .from("metrics_daily")
    .select("*")
    .eq("client_id", client.id)
    .order("date", { ascending: true });
  if (days > 0) {
    const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    metricsQuery = metricsQuery.gte("date", since);
  }
  const { data: rows } = await metricsQuery;

  // Merge synced integration metrics into the same daily buckets:
  // spend + conversions roll into the report totals, and each platform
  // gets its own aggregate for grouped KPI cards/charts.
  const { data: integrations } = await supabase
    .from("integrations")
    .select("id, platform, account_name")
    .eq("client_id", client.id);
  const intIds = (integrations ?? []).map((i) => i.id);
  const platformById = new Map(
    (integrations ?? []).map((i) => [i.id as string, i.platform as string])
  );

  const intByDate = new Map<
    string,
    {
      spend: number;
      conversions: number;
      impressions: number;
      clicks: number;
      reach: number;
      // True when ANY metric is non-zero — sync writes a row per day even
      // for empty days, and those must not stretch the report date range.
      any: boolean;
    }
  >();

  // Per-platform aggregation: platform → metric totals + daily series.
  const PLATFORM_LABELS: Record<string, string> = {
    meta_ads: "Meta Ads",
    facebook_page: "Facebook Page",
    instagram: "Instagram",
    ga4: "Google Analytics",
  };
  const platformTotals = new Map<string, Map<string, number>>();
  const platformByDate = new Map<
    string,
    Map<string, Map<string, number>>
  >();
  const addMetric = (
    totals: Map<string, number>,
    key: string,
    value: number
  ) => totals.set(key, (totals.get(key) ?? 0) + value);

  if (intIds.length > 0) {
    let intQuery = supabase
      .from("integration_metrics_daily")
      .select("integration_id, date, metrics")
      .in("integration_id", intIds);
    if (days > 0) {
      const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      intQuery = intQuery.gte("date", since);
    }
    const { data: intRows } = await intQuery;
    for (const r of intRows ?? []) {
      const m = (r.metrics ?? {}) as Record<string, number>;
      const date = String(r.date).slice(0, 10);
      const cur = intByDate.get(date) ?? {
        spend: 0,
        conversions: 0,
        impressions: 0,
        clicks: 0,
        reach: 0,
        any: false,
      };
      cur.any =
        cur.any || Object.values(m).some((v) => Number(v) !== 0);
      cur.spend += Number(m.spend) || 0;
      cur.conversions += Number(m.conversions) || 0;
      cur.impressions += Number(m.impressions) || 0;
      cur.clicks += Number(m.clicks) || 0;
      cur.reach += Number(m.reach) || 0;
      intByDate.set(date, cur);

      const platform = platformById.get(r.integration_id as string);
      if (!platform) continue;
      let totals = platformTotals.get(platform);
      if (!totals) {
        totals = new Map();
        platformTotals.set(platform, totals);
      }
      let dayMap = platformByDate.get(platform);
      if (!dayMap) {
        dayMap = new Map();
        platformByDate.set(platform, dayMap);
      }
      let dayMetrics = dayMap.get(date);
      if (!dayMetrics) {
        dayMetrics = new Map();
        dayMap.set(date, dayMetrics);
      }
      for (const [key, raw] of Object.entries(m)) {
        const value = Number(raw);
        if (!Number.isFinite(value) || value === 0) continue;
        addMetric(totals, key, value);
        addMetric(dayMetrics, key, value);
      }
    }
  }

  // Per-campaign totals (Meta Ads) — feeds the Monday Signal breakdown.
  const campaignMap = new Map<string, { spend: number; conversions: number }>();
  if (intIds.length > 0) {
    let campQuery = supabase
      .from("campaign_metrics_daily")
      .select("campaign_name, date, metrics")
      .in("integration_id", intIds);
    if (days > 0) {
      const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      campQuery = campQuery.gte("date", since);
    }
    const { data: campRows } = await campQuery;
    for (const r of campRows ?? []) {
      const name = String(r.campaign_name ?? "").trim() || "Campaign";
      const m = (r.metrics ?? {}) as Record<string, number>;
      const cur = campaignMap.get(name) ?? { spend: 0, conversions: 0 };
      cur.spend += Number(m.spend) || 0;
      cur.conversions += Number(m.conversions) || 0;
      campaignMap.set(name, cur);
    }
  }
  const campaigns = Array.from(campaignMap.entries())
    .filter(([, v]) => v.spend > 0 || v.conversions > 0)
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.spend - a.spend);

  // Only expose platforms that actually have non-zero data.
  const platforms = Array.from(platformTotals.entries())
    .filter(([, totals]) => Array.from(totals.values()).some((v) => v !== 0))
    .map(([platform, totals]) => {
      const dayMap = platformByDate.get(platform) ?? new Map();
      return {
        platform,
        label: PLATFORM_LABELS[platform] ?? platform,
        totals: Object.fromEntries(totals),
        overTime: Array.from(dayMap.entries())
          // Skip zero-filled dates — sync writes a row per day in the window,
          // but only dates with real metrics should appear on charts.
          .filter(([, metrics]) => metrics.size > 0)
          .map(([date, metrics]) => ({
            date,
            metrics: Object.fromEntries(metrics),
          }))
          .sort((a, b) => a.date.localeCompare(b.date)),
      };
    });

  // Social sections are meaningless without Facebook/Instagram data — hide
  // them instead of showing AI paragraphs that admit "no data available".
  const hasSocialData = platforms.some((p) =>
    ["facebook_page", "instagram"].includes(p.platform)
  );
  const SOCIAL_SECTION_RE =
    /social media|platform breakdown|audience insights/i;

  const metrics = [...((rows ?? []) as MetricRow[])];
  const existingDates = new Set(metrics.map((r) => String(r.date).slice(0, 10)));
  intByDate.forEach((v, date) => {
    // Only merge days that actually have integration data and aren't
    // already covered by metrics_daily — zero-filled sync days must not
    // stretch the report date range, and real ad days must not be lost.
    // spend/conversions start at 0: the merge loop below adds the
    // integration values exactly once.
    if (v.any && !existingDates.has(date)) {
      metrics.push({
        date,
        sessions: 0,
        users: 0,
        pageviews: 0,
        conversions: 0,
        revenue: 0,
        spend: 0,
      });
    }
  });
  metrics.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const r of metrics) {
    const v = intByDate.get(String(r.date).slice(0, 10));
    if (v) {
      r.spend = (Number(r.spend ?? 0) || 0) + v.spend;
      r.conversions = (Number(r.conversions ?? 0) || 0) + v.conversions;
    }
  }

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

  // Aggregate ad metrics across all connected integrations.
  const adsTotals = { spend: 0, impressions: 0, clicks: 0, reach: 0 };
  intByDate.forEach((v) => {
    adsTotals.spend += v.spend;
    adsTotals.impressions += v.impressions;
    adsTotals.clicks += v.clicks;
    adsTotals.reach += v.reach;
  });
  const hasAds =
    adsTotals.spend > 0 ||
    adsTotals.impressions > 0 ||
    adsTotals.clicks > 0 ||
    adsTotals.reach > 0;

  // Daily ad series for the spend-over-time chart — data dates only.
  const adsOverTime = hasAds
    ? Array.from(intByDate.entries())
        .filter(([, v]) => v.spend > 0 || v.impressions > 0 || v.clicks > 0 || v.reach > 0)
        .map(([date, v]) => ({ date, ...v }))
        .sort((a, b) => a.date.localeCompare(b.date))
    : undefined;

  return {
    client: {
      agency_id: client.agency_id,
      agency_name: agencyName,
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
    ...(hasAds ? { ads: adsTotals, adsOverTime } : {}),
    ...(platforms.length > 0 ? { platforms } : {}),
    ...(campaigns.length > 0 ? { campaigns } : {}),
    lastUpdated: new Date().toISOString(),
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
            .filter(
              (s) =>
                s.content.trim().length > 0 &&
                (hasSocialData || !SOCIAL_SECTION_RE.test(s.title))
            ),
        }
      : {}),
  } as PublicReportData & { dateRange?: { from: string; to: string } };
}
