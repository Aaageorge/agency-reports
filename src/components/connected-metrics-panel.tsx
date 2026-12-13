"use client";

import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Facebook, Instagram, MousePointerClick, TrendingUp, PlugZap, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface IntegrationMetrics {
  id: string;
  platform: string;
  account_name: string | null;
  status: string;
  days: { date: string; metrics: Record<string, number> }[];
  lastSync: { status?: string; error?: string | null; finished_at?: string | null } | null;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const PLATFORM_META: Record<string, { label: string; icon: React.ElementType; primary: string; metrics: { key: string; label: string; format?: "money" | "compact" }[] }> = {
  meta_ads: {
    label: "Meta Ads",
    icon: MousePointerClick,
    primary: "spend",
    metrics: [
      { key: "spend", label: "Spend", format: "money" },
      { key: "impressions", label: "Impressions", format: "compact" },
      { key: "clicks", label: "Clicks", format: "compact" },
      { key: "conversions", label: "Conversions", format: "compact" },
    ],
  },
  facebook_page: {
    label: "Facebook Page",
    icon: Facebook,
    primary: "impressions",
    metrics: [
      { key: "impressions", label: "Impressions", format: "compact" },
      { key: "engagement", label: "Engagement", format: "compact" },
      { key: "new_followers", label: "New followers", format: "compact" },
      { key: "followers", label: "Followers", format: "compact" },
    ],
  },
  instagram: {
    label: "Instagram",
    icon: Instagram,
    primary: "reach",
    metrics: [
      { key: "reach", label: "Reach", format: "compact" },
      { key: "followers", label: "Followers", format: "compact" },
      { key: "profile_views", label: "Profile views", format: "compact" },
      { key: "engagement", label: "Engagement", format: "compact" },
    ],
  },
  ga4: {
    label: "Google Analytics",
    icon: TrendingUp,
    primary: "sessions",
    metrics: [
      { key: "sessions", label: "Sessions", format: "compact" },
      { key: "users", label: "Users", format: "compact" },
      { key: "pageviews", label: "Pageviews", format: "compact" },
      { key: "conversions", label: "Conversions", format: "compact" },
    ],
  },
};

function fmt(value: number, format?: string) {
  if (format === "money") {
    return `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}

export function ConnectedMetricsPanel({ clientId }: { clientId: string }) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const { data, isLoading, mutate } = useSWR<{ integrations: IntegrationMetrics[] }>(
    `/api/clients/${clientId}/connected-metrics?days=${days}`,
    fetcher,
    { revalidateOnFocus: false }
  );

  const integrations = data?.integrations ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">Connected accounts</CardTitle>
          <p className="text-xs text-muted-foreground">
            Live metrics synced automatically from connected accounts.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border p-1">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                days === d ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
              )}
            >
              {d}d
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" /> Loading metrics…
          </div>
        ) : integrations.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg border border-dashed py-10 text-center">
            <PlugZap className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">No accounts connected to this client</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Connect Meta ads, Facebook, Instagram, or Google Analytics to see live metrics here.
            </p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/dashboard/connections">Go to Connections</Link>
            </Button>
          </div>
        ) : (
          integrations.map((integration) => {
            const meta = PLATFORM_META[integration.platform] ?? {
              label: integration.platform,
              icon: TrendingUp,
              primary: Object.keys(integration.days[0]?.metrics ?? {})[0] ?? "value",
              metrics: [],
            };
            const Icon = meta.icon;
            const chartData = integration.days.map((d) => ({
              date: d.date,
              value: d.metrics[meta.primary] ?? 0,
            }));
            const totals = integration.days.reduce<Record<string, number>>((acc, d) => {
              for (const [k, v] of Object.entries(d.metrics)) acc[k] = (acc[k] ?? 0) + (v ?? 0);
              return acc;
            }, {});
            const shownMetrics = meta.metrics.length
              ? meta.metrics
              : Object.keys(totals).map((k) => ({ key: k, label: k, format: undefined as string | undefined }));

            return (
              <div key={integration.id} className="space-y-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-primary/10 p-1.5">
                    <Icon className="h-4 w-4 text-primary" />
                  </span>
                  <span className="font-medium">{integration.account_name ?? integration.platform}</span>
                  <Badge variant="secondary">{meta.label}</Badge>
                  <Badge
                    variant={integration.status === "active" ? "outline" : "destructive"}
                    className="capitalize"
                  >
                    {integration.status}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto h-7 px-2 text-xs"
                    onClick={() => mutate()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {integration.lastSync?.error && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Last sync issue: {integration.lastSync.error}
                  </p>
                )}
                {chartData.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No metrics yet — data appears after the next sync.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {shownMetrics.slice(0, 4).map((m) => (
                        <div key={m.key} className="rounded-lg bg-muted/50 px-3 py-2">
                          <p className="text-[11px] text-muted-foreground">{m.label}</p>
                          <p className="text-sm font-semibold">{fmt(totals[m.key] ?? 0, m.format)}</p>
                        </div>
                      ))}
                    </div>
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
                          <YAxis
                            tick={{ fontSize: 10 }}
                            tickLine={false}
                            axisLine={false}
                            width={48}
                            tickFormatter={(v: number) => fmt(v, meta.metrics.find((m) => m.key === meta.primary)?.format)}
                          />
                          <Tooltip
                            labelFormatter={(d) => new Date(d).toLocaleDateString()}
                            formatter={(v) => [fmt(Number(v), meta.metrics.find((m) => m.key === meta.primary)?.format), meta.metrics.find((m) => m.key === meta.primary)?.label ?? meta.primary]}
                            contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                          />
                          <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
