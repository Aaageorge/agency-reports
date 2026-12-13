"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { motion } from "framer-motion";
import { Users, MousePointerClick, Percent, DollarSign, RefreshCw, BarChart3, Download, Facebook, Instagram, TrendingUp } from "lucide-react";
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

  return (
    <div id="report-export" className="min-h-screen bg-muted/30">
      {/* Client-branded header */}
      <header className="border-b bg-card">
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
            <span className="hidden items-center gap-2 sm:flex">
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
        {report.trafficOverTime.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center rounded-xl border bg-card px-6 py-16 text-center"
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
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          <MetricCard title="Total sessions" value={formatCompact(totals.sessions)} icon={MousePointerClick} color={primary} />
          <MetricCard title="Unique users" value={formatCompact(totals.users)} icon={Users} color={report.client.secondary_color || "#64748b"} />
          <MetricCard title="Conversions" value={formatCompact(totals.conversions)} icon={Percent} color="#16a34a" />
          <MetricCard
            title="Conversion rate"
            value={`${totals.conversionRate.toFixed(2)}%`}
            icon={DollarSign}
            color="#d97706"
          />
        </motion.div>

        <motion.div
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

        <div className="grid gap-6 lg:grid-cols-2">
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
                {report.trafficSources.length === 0 ? (
                  <EmptyState />
                ) : (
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
                )}
              </CardContent>
            </Card>
          </motion.div>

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
                {report.topPages.length === 0 ? (
                  <EmptyState />
                ) : (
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
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        </>
        )}

        {report.connectedAccounts && report.connectedAccounts.length > 0 && (
          <ConnectedAccountsSection accounts={report.connectedAccounts} primaryColor={primary} />
        )}

        {report.sections && report.sections.length > 0 && (
          <motion.div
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

        <footer className="pt-4 text-center text-xs text-muted-foreground">
          Powered by AgencyReports · Data refreshes automatically every 5 minutes
        </footer>
      </main>
    </div>
  );
}

const CONNECTED_PLATFORM: Record<
  string,
  { label: string; icon: React.ElementType; primary: string; money?: boolean }
> = {
  meta_ads: { label: "Meta Ads", icon: MousePointerClick, primary: "spend", money: true },
  facebook_page: { label: "Facebook Page", icon: Facebook, primary: "impressions" },
  instagram: { label: "Instagram", icon: Instagram, primary: "reach" },
  ga4: { label: "Google Analytics", icon: TrendingUp, primary: "sessions" },
};

function metricLabel(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function ConnectedAccountsSection({
  accounts,
  primaryColor,
}: {
  accounts: NonNullable<PublicReportData["connectedAccounts"]>;
  primaryColor: string;
}) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Connected accounts</h2>
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                days === d ? "text-white" : "text-muted-foreground hover:bg-accent"
              }`}
              style={days === d ? { backgroundColor: primaryColor } : undefined}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {accounts.map((account) => {
          const meta = CONNECTED_PLATFORM[account.platform] ?? {
            label: account.platform,
            icon: BarChart3,
            primary: "value",
          };
          const Icon = meta.icon;
          const rows = account.days.filter((d) => d.date >= cutoff);
          const chartData = rows.map((d) => ({
            date: d.date,
            value: d.metrics[meta.primary] ?? 0,
          }));
          const totals: Record<string, number> = {};
          for (const d of rows) {
            for (const [k, v] of Object.entries(d.metrics)) totals[k] = (totals[k] ?? 0) + (v ?? 0);
          }
          const topMetrics = Object.entries(totals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4);

          return (
            <Card key={`${account.platform}-${account.name}`}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${primaryColor}1a` }}
                  >
                    <Icon className="h-4 w-4" style={{ color: primaryColor }} />
                  </span>
                  <span className="truncate">{account.name}</span>
                  <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {meta.label}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topMetrics.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {topMetrics.map(([key, value]) => (
                      <div key={key} className="rounded-lg bg-muted/50 px-2.5 py-1.5">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          {metricLabel(key)}
                        </p>
                        <p className="text-sm font-semibold">
                          {meta.money && key === "spend"
                            ? `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
                            : formatCompact(value)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(d: string) =>
                          new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                        }
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={24}
                      />
                      <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={44} tickFormatter={formatCompact} />
                      <Tooltip
                        labelFormatter={(d) => new Date(d).toLocaleDateString()}
                        formatter={(v) => [
                          meta.money && meta.primary === "spend"
                            ? `$${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                            : formatCompact(Number(v)),
                          metricLabel(meta.primary),
                        ]}
                        contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                      />
                      <Line type="monotone" dataKey="value" stroke={primaryColor} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </motion.div>
  );
}

function EmptyState() {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
      No data yet — connect an ad account to start tracking.
    </div>
  );
}
