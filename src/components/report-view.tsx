"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { motion } from "framer-motion";
import { Users, MousePointerClick, Percent, DollarSign, RefreshCw, BarChart3, Download, Eye, Target } from "lucide-react";
import type { PublicReportData } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";

const PIE_COLORS = ["#1e40af", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe", "#64748b"];

function formatCompact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatMoney(n: number) {
  return `$${n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatMetric(value: number, format: "money" | "compact" | "percent") {
  if (format === "money") return formatMoney(value);
  if (format === "percent") return `${value.toFixed(2)}%`;
  return formatCompact(value);
}

// KPI cards rendered per connected platform — only keys with data appear.
const PLATFORM_KPIS: Record<
  string,
  { key: string; title: string; format: "money" | "compact" | "percent" }[]
> = {
  meta_ads: [
    { key: "spend", title: "Spend", format: "money" },
    { key: "impressions", title: "Impressions", format: "compact" },
    { key: "clicks", title: "Clicks", format: "compact" },
    { key: "reach", title: "Reach", format: "compact" },
  ],
  facebook_page: [
    { key: "impressions", title: "Impressions", format: "compact" },
    { key: "engagement", title: "Engagement", format: "compact" },
    { key: "new_followers", title: "New followers", format: "compact" },
    { key: "followers", title: "Followers", format: "compact" },
  ],
  instagram: [
    { key: "reach", title: "Reach", format: "compact" },
    { key: "followers", title: "Followers", format: "compact" },
    { key: "profile_views", title: "Profile views", format: "compact" },
    { key: "engagement", title: "Engagement", format: "compact" },
  ],
  ga4: [
    { key: "sessions", title: "Sessions", format: "compact" },
    { key: "users", title: "Unique users", format: "compact" },
    { key: "conversions", title: "Conversions", format: "compact" },
    { key: "conversion_rate", title: "Conversion rate", format: "percent" },
  ],
};

const PLATFORM_COLORS: Record<string, string> = {
  meta_ads: "#dc2626",
  facebook_page: "#2563eb",
  instagram: "#db2777",
  ga4: "#16a34a",
};

const PLATFORM_ORDER = ["meta_ads", "facebook_page", "instagram", "ga4"];

// Which metric keys each platform charts, and the chart title.
const PLATFORM_CHARTS: Record<string, { title: string; keys: string[] }> = {
  meta_ads: { title: "Ad spend over time", keys: ["spend"] },
  facebook_page: { title: "Impressions over time", keys: ["impressions", "engagement"] },
  instagram: { title: "Reach over time", keys: ["reach", "followers"] },
};

const CHART_PALETTE = ["#dc2626", "#2563eb", "#db2777", "#16a34a", "#d97706", "#7c3aed"];

const KPI_ICONS: Record<string, React.ElementType> = {
  spend: DollarSign,
  impressions: Eye,
  clicks: MousePointerClick,
  reach: Target,
  followers: Users,
  engagement: Percent,
  profile_views: Eye,
  new_followers: Users,
  sessions: MousePointerClick,
  users: Users,
  conversions: Percent,
  conversion_rate: DollarSign,
  ctr: Percent,
  cpm: DollarSign,
  cpc: DollarSign,
  cpa: DollarSign,
  landing_page_views: Eye,
};

function MetricCard({
  title,
  value,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}1a` }}>
          <Icon className="h-5 w-5" style={{ color }} />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

const fetcher = (url: string): Promise<PublicReportData> =>
  fetch(url, { cache: "no-store" }).then((r) => r.json());

export function ReportView({
  initialData,
  exportOffice = false,
  showPoweredBy = true,
  disableRefresh = false,
}: {
  initialData: PublicReportData;
  // Agency plan unlocks Word/PowerPoint export in addition to PDF.
  exportOffice?: boolean;
  // Free-tier reports carry the "Powered by" badge; paid plans remove it.
  showPoweredBy?: boolean;
  // Demo/static reports: skip the live SWR fetch entirely.
  disableRefresh?: boolean;
}) {
  const [templateIndex, setTemplateIndex] = useState(0);
  const reportUrl = `/api/reports/${initialData.client.slug}${templateIndex > 0 ? `?t=${templateIndex}` : ""}`;
  const { data } = useSWR<PublicReportData>(disableRefresh ? null : reportUrl, fetcher, {
    refreshInterval: 5 * 60 * 1000,
    fallbackData: templateIndex === 0 ? initialData : undefined,
    revalidateOnFocus: false,
  });
  const report = data ?? (templateIndex === 0 ? initialData : null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [fullRange, setFullRange] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const primary = report?.client.primary_color || "#1e40af";

  useEffect(() => {
    if (data) setLastRefresh(new Date());
  }, [data]);

  if (!report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { totals } = report;

  // Only render cards/charts that actually have data for this window.
  const hasTrafficData = report.trafficOverTime.some(
    (p) => p.sessions > 0 || p.users > 0
  );
  const hasSources = report.trafficSources.length > 0;
  const hasPages = report.topPages.length > 0;
  // No GA4 integration — when website-source data is absent, the donut
  // falls back to Meta campaign spend so it always has real data.
  const campaignDonut = (report.campaigns ?? [])
    .filter((c) => c.spend > 0)
    .map((c) => ({
      name: c.name.length > 28 ? `${c.name.slice(0, 27)}…` : c.name,
      value: c.spend,
    }));
  const donutData =
    report.trafficSources.length > 0 ? report.trafficSources : campaignDonut;
  const donutTitle =
    report.trafficSources.length > 0 ? "Traffic sources" : "Spend by campaign";
  const hasDonut = donutData.length > 0;
  const platforms = [...(report.platforms ?? [])].sort(
    (a, b) =>
      (PLATFORM_ORDER.indexOf(a.platform) === -1
        ? PLATFORM_ORDER.length
        : PLATFORM_ORDER.indexOf(a.platform)) -
      (PLATFORM_ORDER.indexOf(b.platform) === -1
        ? PLATFORM_ORDER.length
        : PLATFORM_ORDER.indexOf(b.platform))
  );
  const hasWebsiteData =
    hasTrafficData || totals.conversions > 0 || totals.revenue > 0;
  const hasAnyMetrics = hasWebsiteData || platforms.length > 0 || hasDonut || hasPages;

  // Auto-zoom time series to [min-7d, max+7d]; "Show full range" disables it.
  const DAY_MS = 24 * 60 * 60 * 1000;
  function zoomed<T extends { date: string }>(series: T[]): T[] {
    if (fullRange || series.length < 2) return series;
    const times = series.map((s) => new Date(`${s.date}T00:00:00Z`).getTime());
    const min = Math.min(...times) - 7 * DAY_MS;
    const max = Math.max(...times) + 7 * DAY_MS;
    return series.filter((s) => {
      const t = new Date(`${s.date}T00:00:00Z`).getTime();
      return t >= min && t <= max;
    });
  }

  const websiteKpis: {
    title: string;
    value: string;
    icon: React.ElementType;
    color: string;
  }[] = [];
  if (totals.sessions > 0) {
    websiteKpis.push({ title: "Total sessions", value: formatCompact(totals.sessions), icon: MousePointerClick, color: primary });
  }
  if (totals.users > 0) {
    websiteKpis.push({ title: "Unique users", value: formatCompact(totals.users), icon: Users, color: report.client.secondary_color || "#64748b" });
  }
  if (totals.conversions > 0) {
    websiteKpis.push({ title: "Conversions", value: formatCompact(totals.conversions), icon: Percent, color: "#16a34a" });
  }
  if (totals.sessions > 0) {
    websiteKpis.push({
      title: "Conversion rate",
      value: `${totals.conversionRate.toFixed(2)}%`,
      icon: DollarSign,
      color: "#d97706",
    });
  }

  return (
    <div id="report-export" className="min-h-screen bg-muted/30">
      {/* Client-branded header */}
      <header data-pdf-block className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div className="flex items-center gap-3">
            {report.client.logo_url && !logoFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={report.client.logo_url}
                alt={report.client.name}
                className="h-10 w-auto max-w-[160px] object-contain"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg font-bold text-white" style={{ backgroundColor: primary }}>
                {report.client.name.slice(0, 1)}
              </div>
            )}
            <div>
              <h1 className="text-lg font-bold">{report.client.name}</h1>
              <p className="text-xs text-muted-foreground">
                Performance report
                {report.dateRange &&
                  ` · ${new Date(report.dateRange.from).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${new Date(report.dateRange.to).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {!disableRefresh && (
            <span className="no-print hidden items-center gap-2 sm:flex">
              <RefreshCw className="h-3.5 w-3.5" />
              Auto-refreshes every 5 min
              {lastRefresh && ` · Updated ${lastRefresh.toLocaleTimeString()}`}
            </span>
            )}
            <button
              onClick={() => setFullRange((v) => !v)}
              className="no-print rounded-md border px-3 py-1.5 text-xs font-medium transition hover:bg-accent"
            >
              {fullRange ? "Zoom to data" : "Show full range"}
            </button>
            <div className="no-print relative">
              <button
                onClick={() => setExportMenuOpen((v) => !v)}
                disabled={downloading}
                className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition hover:bg-accent disabled:opacity-50"
              >
                {downloading ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {downloading ? "Generating..." : "Export"}
              </button>
              {exportMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setExportMenuOpen(false)} />
                  <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-md border bg-card shadow-lg">
                    <button
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent"
                      onClick={async () => {
                        setExportMenuOpen(false);
                        setDownloading(true);
                        try {
                          const { generateMondaySignalPDF } = await import("@/lib/monday-signal-pdf");
                          await generateMondaySignalPDF(report);
                        } catch {
                          // keep silent — user can retry
                        } finally {
                          setDownloading(false);
                        }
                      }}
                    >
                      Monday Signal (PDF)
                    </button>
                    <button
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent"
                      onClick={async () => {
                        setExportMenuOpen(false);
                        setDownloading(true);
                        try {
                          const { generateReportPDF } = await import("@/lib/generate-pdf");
                          await generateReportPDF(report);
                        } catch {
                          // keep silent — user can retry
                        } finally {
                          setDownloading(false);
                        }
                      }}
                    >
                      Deep-dive report (PDF)
                    </button>
                    {exportOffice ? (
                      <>
                        <button
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent"
                          onClick={async () => {
                            setExportMenuOpen(false);
                            setDownloading(true);
                            try {
                              const { generateReportDOCX } = await import("@/lib/export-docx");
                              await generateReportDOCX(report);
                            } finally {
                              setDownloading(false);
                            }
                          }}
                        >
                          Word (.docx)
                        </button>
                        <button
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent"
                          onClick={async () => {
                            setExportMenuOpen(false);
                            setDownloading(true);
                            try {
                              const { generateReportPPTX } = await import("@/lib/export-pptx");
                              await generateReportPPTX(report);
                            } finally {
                              setDownloading(false);
                            }
                          }}
                        >
                          PowerPoint (.pptx)
                        </button>
                      </>
                    ) : (
                      <Link
                        href="/pricing"
                        onClick={() => setExportMenuOpen(false)}
                        className="block border-t px-3 py-2 text-xs text-muted-foreground hover:bg-accent"
                      >
                        Word & PowerPoint — Agency plan
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {report.templates && report.templates.length > 1 && (
          <div className="no-print flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Report:</span>
            {report.templates.map((t) => (
              <button
                key={t.index}
                onClick={() => setTemplateIndex(t.index)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  t.index === templateIndex
                    ? "border-transparent text-white"
                    : "bg-card text-muted-foreground hover:bg-accent"
                }`}
                style={t.index === templateIndex ? { backgroundColor: primary } : undefined}
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
        {!hasAnyMetrics ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="no-print flex flex-col items-center rounded-xl border bg-card px-6 py-16 text-center"
            data-pdf-block
          >
            <BarChart3 className="mb-4 h-12 w-12 text-muted-foreground" />
            <h2 className="text-lg font-semibold">No data yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              No data yet — connect your first ad account to see live metrics.
            </p>
            <Button asChild className="no-print mt-4">
              <Link href="/dashboard/connections">Connect account</Link>
            </Button>
          </motion.div>
        ) : (
        <>
        {platforms.map((p) => {
          const color = PLATFORM_COLORS[p.platform] ?? primary;
          const defs = PLATFORM_KPIS[p.platform] ?? [];
          const known = new Set(defs.map((d) => d.key));
          const extras = Object.keys(p.totals).filter(
            (k) => !known.has(k) && p.totals[k] !== 0
          );
          const kpisForPlatform = [
            ...defs
              .filter((d) => (p.totals[d.key] ?? 0) !== 0)
              .map((d) => ({
                title: d.title,
                value: formatMetric(p.totals[d.key], d.format),
                icon: KPI_ICONS[d.key] ?? BarChart3,
                color,
              })),
            ...extras.map((k) => {
              const v = p.totals[k];
              const value = /ctr|rate|percent/i.test(k)
                ? `${v.toFixed(2)}%`
                : /cpm|cpc|cpa|cost/i.test(k)
                  ? formatMoney(v)
                  : formatCompact(v);
              return {
                title: k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
                value,
                icon: KPI_ICONS[k] ?? BarChart3,
                color,
              };
            }),
          ];
          const chartCfg = PLATFORM_CHARTS[p.platform];
          const chartKeys = (chartCfg?.keys ?? []).filter((k) =>
            p.overTime.some((d) => (d.metrics[k] ?? 0) !== 0)
          );
          const chartData = zoomed(p.overTime).map((d) => ({
            date: d.date,
            ...d.metrics,
          }));
          const hasChart = chartData.length > 0 && chartKeys.length > 0;
          return (
            <div key={p.platform} data-pdf-block className="space-y-4">
              <h2 className="text-lg font-semibold">{p.label} Performance</h2>
              {kpisForPlatform.length > 0 && (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {kpisForPlatform.map((k) => (
                    <MetricCard key={k.title} title={k.title} value={k.value} icon={k.icon} color={k.color} />
                  ))}
                </div>
              )}
              {hasChart && (
                <Card>
                  <CardHeader>
                    <CardTitle>{chartCfg?.title ?? `${p.label} over time`}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis
                            dataKey="date"
                            tickFormatter={(d: string) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                            tick={{ fontSize: 12 }}
                            tickLine={false}
                          />
                          <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                          <Tooltip
                            labelFormatter={(d) => new Date(d).toLocaleDateString()}
                            formatter={(value, name) => [
                              name === "Spend" ? formatMoney(Number(value)) : formatCompact(Number(value)),
                              name,
                            ]}
                            contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                          />
                          {chartKeys.map((k, i) => (
                            <Line
                              key={k}
                              type="monotone"
                              dataKey={k}
                              name={k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                              stroke={i === 0 ? color : CHART_PALETTE[i % CHART_PALETTE.length]}
                              strokeWidth={2}
                              dot={false}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          );
        })}

        {hasWebsiteData && (
        <div data-pdf-block className="space-y-4">
          <h2 className="text-lg font-semibold">Website Analytics</h2>
          {websiteKpis.length > 0 && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {websiteKpis.map((k) => (
              <MetricCard key={k.title} title={k.title} value={k.value} icon={k.icon} color={k.color} />
            ))}
          </div>
          )}
        </div>
        )}

        {hasTrafficData && (
        <motion.div
          data-pdf-block
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Traffic over time</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={zoomed(report.trafficOverTime)}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(d: string) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip
                      labelFormatter={(d) => new Date(d).toLocaleDateString()}
                      contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                    />
                    <Line type="monotone" dataKey="sessions" name="Sessions" stroke={primary} strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="users" name="Users" stroke={report.client.secondary_color || "#64748b"} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        )}

        {(hasDonut || hasPages) && (
        <div data-pdf-block className="grid gap-6 lg:grid-cols-2">
          {hasDonut && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="h-full">
              <CardHeader>
                <CardTitle>{donutTitle}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex h-64 items-center">
                    <ResponsiveContainer width="55%" height="100%">
                      <PieChart>
                        <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                          {donutData.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <ul className="flex-1 space-y-2 text-sm">
                      {donutData.map((s, i) => (
                        <li key={s.name} className="flex items-center gap-2">
                          <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                          <span className="flex-1 truncate">{s.name}</span>
                          <span className="font-medium">{formatCompact(s.value)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
              </CardContent>
            </Card>
          </motion.div>
          )}

          {hasPages && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Top pages</CardTitle>
              </CardHeader>
              <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.topPages} layout="vertical" margin={{ left: 8, right: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-muted" />
                        <XAxis type="number" hide />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={140}
                          tick={{ fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "hsl(var(--muted))" }}
                          contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                        />
                        <Bar dataKey="views" name="Views" fill={primary} radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
              </CardContent>
            </Card>
          </motion.div>
          )}
        </div>
        )}

        </>
        )}

        {report.sections && report.sections.length > 0 && (
          <motion.div
            data-pdf-block
            data-pdf-split
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6"
          >
            {report.sections.map((section, i) => (
              <Card key={i}>
                <CardHeader>
                  <CardTitle>{section.title}</CardTitle>
                  {section.summary && (
                    <p className="text-sm italic text-muted-foreground">{section.summary}</p>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {section.content}
                  </p>
                </CardContent>
              </Card>
            ))}
          </motion.div>
        )}

        {showPoweredBy && (
          <footer data-pdf-block className="pt-4 text-center text-xs text-muted-foreground">
            Powered by Agency Reports
          </footer>
        )}
      </main>
    </div>
  );
}


