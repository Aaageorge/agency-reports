"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { motion } from "framer-motion";
import { Users, MousePointerClick, Percent, DollarSign, RefreshCw, BarChart3, Download, Eye, Target } from "lucide-react";
import type { PublicReportData } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export function ReportView({ initialData }: { initialData: PublicReportData }) {
  const [templateIndex, setTemplateIndex] = useState(0);
  const reportUrl = `/api/reports/${initialData.client.slug}${templateIndex > 0 ? `?t=${templateIndex}` : ""}`;
  const { data } = useSWR<PublicReportData>(reportUrl, fetcher, {
    refreshInterval: 5 * 60 * 1000,
    fallbackData: templateIndex === 0 ? initialData : undefined,
    revalidateOnFocus: false,
  });
  const report = data ?? (templateIndex === 0 ? initialData : null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [downloading, setDownloading] = useState(false);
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
  const ads = report.ads;

  // Only render cards/charts that actually have data for this window.
  const hasTrafficData = report.trafficOverTime.some(
    (p) => p.sessions > 0 || p.users > 0
  );
  const hasSources = report.trafficSources.length > 0;
  const hasPages = report.topPages.length > 0;
  const hasAdsData =
    !!ads && (ads.spend > 0 || ads.impressions > 0 || ads.clicks > 0 || ads.reach > 0);
  const hasAnyMetrics =
    hasTrafficData || totals.conversions > 0 || totals.revenue > 0 || hasAdsData;

  const kpis: {
    title: string;
    value: string;
    icon: React.ElementType;
    color: string;
  }[] = [];
  if (totals.sessions > 0) {
    kpis.push({ title: "Total sessions", value: formatCompact(totals.sessions), icon: MousePointerClick, color: primary });
  }
  if (totals.users > 0) {
    kpis.push({ title: "Unique users", value: formatCompact(totals.users), icon: Users, color: report.client.secondary_color || "#64748b" });
  }
  if (totals.conversions > 0) {
    kpis.push({ title: "Conversions", value: formatCompact(totals.conversions), icon: Percent, color: "#16a34a" });
  }
  if (totals.sessions > 0) {
    kpis.push({
      title: "Conversion rate",
      value: `${totals.conversionRate.toFixed(2)}%`,
      icon: DollarSign,
      color: "#d97706",
    });
  }
  if (ads && ads.spend > 0) {
    kpis.push({
      title: "Ad spend",
      value: `$${ads.spend.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      icon: DollarSign,
      color: "#dc2626",
    });
  }
  if (ads && ads.impressions > 0) {
    kpis.push({ title: "Impressions", value: formatCompact(ads.impressions), icon: Eye, color: "#7c3aed" });
  }
  if (ads && ads.clicks > 0) {
    kpis.push({ title: "Ad clicks", value: formatCompact(ads.clicks), icon: MousePointerClick, color: "#0891b2" });
  }
  if (ads && ads.reach > 0) {
    kpis.push({ title: "Ad reach", value: formatCompact(ads.reach), icon: Target, color: "#db2777" });
  }

  return (
    <div id="report-export" className="min-h-screen bg-muted/30">
      {/* Client-branded header */}
      <header data-pdf-block className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div className="flex items-center gap-3">
            {report.client.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={report.client.logo_url} alt={report.client.name} className="h-10 w-auto max-w-[160px] object-contain" />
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
            <span className="no-print hidden items-center gap-2 sm:flex">
              <RefreshCw className="h-3.5 w-3.5" />
              Auto-refreshes every 5 min
              {lastRefresh && ` · Updated ${lastRefresh.toLocaleTimeString()}`}
            </span>
            <button
              onClick={async () => {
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
              disabled={downloading}
              className="no-print flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition hover:bg-accent disabled:opacity-50"
            >
              {downloading ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {downloading ? "Generating..." : "PDF"}
            </button>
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
              This report doesn&apos;t have any metrics yet. Data will appear here automatically
              once tracking is connected or a CSV import is added.
            </p>
          </motion.div>
        ) : (
        <>
        {kpis.length > 0 && (
        <motion.div
          data-pdf-block
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          {kpis.map((k) => (
            <MetricCard key={k.title} title={k.title} value={k.value} icon={k.icon} color={k.color} />
          ))}
        </motion.div>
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
                  <LineChart data={report.trafficOverTime}>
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

        {hasAdsData && report.adsOverTime && report.adsOverTime.length > 0 && (
        <motion.div
          data-pdf-block
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.07 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Ad spend over time</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.adsOverTime}>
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
                        name === "Spend"
                          ? `$${Number(value).toLocaleString()}`
                          : Number(value).toLocaleString(),
                        name,
                      ]}
                      contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                    />
                    <Bar dataKey="spend" name="Spend" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        )}

        {(hasSources || hasPages) && (
        <div data-pdf-block className="grid gap-6 lg:grid-cols-2">
          {hasSources && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Traffic sources</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex h-64 items-center">
                    <ResponsiveContainer width="55%" height="100%">
                      <PieChart>
                        <Pie data={report.trafficSources} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                          {report.trafficSources.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <ul className="flex-1 space-y-2 text-sm">
                      {report.trafficSources.map((s, i) => (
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

        <footer data-pdf-block className="pt-4 text-center text-xs text-muted-foreground">
          Powered by AgencyReports
        </footer>
      </main>
    </div>
  );
}


