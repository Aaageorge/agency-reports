"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, MousePointerClick, Percent, DollarSign, RefreshCw, BarChart3, Download } from "lucide-react";
import type { PublicReportData } from "@/lib/types";
import { generateReportPDF } from "@/lib/generate-pdf";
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

export function ReportView({ initialData }: { initialData: PublicReportData }) {
  const [data, setData] = useState(initialData);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const primary = data.client.primary_color || "#1e40af";

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/reports/${data.client.slug}`, { cache: "no-store" });
        if (res.ok) {
          setData(await res.json());
          setLastRefresh(new Date());
        }
      } catch {
        // keep stale data on network errors
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [data.client.slug]);

  const { totals } = data;

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Client-branded header */}
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div className="flex items-center gap-3">
            {data.client.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.client.logo_url} alt={data.client.name} className="h-10 w-auto max-w-[160px] object-contain" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg font-bold text-white" style={{ backgroundColor: primary }}>
                {data.client.name.slice(0, 1)}
              </div>
            )}
            <div>
              <h1 className="text-lg font-bold">{data.client.name}</h1>
              <p className="text-xs text-muted-foreground">
                Performance report
                {data.dateRange &&
                  ` · ${new Date(data.dateRange.from).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${new Date(data.dateRange.to).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`}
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
              onClick={() => generateReportPDF(data)}
              className="no-print flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition hover:bg-accent"
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {data.trafficOverTime.length === 0 ? (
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
          <MetricCard title="Unique users" value={formatCompact(totals.users)} icon={Users} color={data.client.secondary_color || "#64748b"} />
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
                  <LineChart data={data.trafficOverTime}>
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
                    <Line type="monotone" dataKey="users" name="Users" stroke={data.client.secondary_color || "#64748b"} strokeWidth={2} dot={false} />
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
                {data.trafficSources.length === 0 ? (
                  <EmptyState />
                ) : (
                  <div className="flex h-64 items-center">
                    <ResponsiveContainer width="55%" height="100%">
                      <PieChart>
                        <Pie data={data.trafficSources} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                          {data.trafficSources.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <ul className="flex-1 space-y-2 text-sm">
                      {data.trafficSources.map((s, i) => (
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
                {data.topPages.length === 0 ? (
                  <EmptyState />
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.topPages} layout="vertical" margin={{ left: 8, right: 16 }}>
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

        {data.sections && data.sections.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6"
          >
            {data.sections.map((section, i) => (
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

function EmptyState() {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
      No data yet — connect an ad account to start tracking.
    </div>
  );
}
