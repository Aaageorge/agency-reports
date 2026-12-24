"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CampaignMetricRow {
  campaignId: string;
  campaignName: string | null;
  accountName: string;
  date: string;
  metrics: Record<string, number>;
}

type SortKey = "spend" | "impressions" | "clicks" | "conversions" | "ctr" | "cpc" | "cpm" | "roas" | "name";

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "name", label: "Campaign", numeric: false },
  { key: "spend", label: "Spend", numeric: true },
  { key: "impressions", label: "Impr.", numeric: true },
  { key: "clicks", label: "Clicks", numeric: true },
  { key: "conversions", label: "Conv.", numeric: true },
  { key: "ctr", label: "CTR", numeric: true },
  { key: "cpc", label: "CPC", numeric: true },
  { key: "cpm", label: "CPM", numeric: true },
  { key: "roas", label: "ROAS", numeric: true },
];

interface AggRow {
  campaignId: string;
  campaignName: string;
  accountName: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  reach: number;
  frequency: number;
  ctr: number;
  cpc: number;
  cpm: number;
  roas: number;
  revenue: number;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtMoney(v: number): string {
  return v.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}
function fmtNum(v: number): string {
  return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
}
function fmtPct(v: number): string {
  return `${v.toFixed(2)}%`;
}
function fmtRoas(v: number): string {
  return v > 0 ? `${v.toFixed(2)}x` : "—";
}

export function MetaPerformance({
  rows,
  days,
  error,
}: {
  rows: CampaignMetricRow[];
  days: number;
  error: string | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [sortKey, setSortKey] = useState<SortKey>("spend");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [accountFilter, setAccountFilter] = useState<string>("all");

  const accounts = useMemo(
    () => Array.from(new Set(rows.map((r) => r.accountName))).sort(),
    [rows]
  );

  const aggregated = useMemo(() => {
    const map = new Map<string, AggRow>();
    for (const r of rows) {
      if (accountFilter !== "all" && r.accountName !== accountFilter) continue;
      const key = `${r.accountName}::${r.campaignId}`;
      let agg = map.get(key);
      if (!agg) {
        agg = {
          campaignId: r.campaignId,
          campaignName: r.campaignName || r.campaignId,
          accountName: r.accountName,
          spend: 0,
          impressions: 0,
          clicks: 0,
          conversions: 0,
          reach: 0,
          frequency: 0,
          ctr: 0,
          cpc: 0,
          cpm: 0,
          roas: 0,
          revenue: 0,
        };
        map.set(key, agg);
      }
      const spend = num(r.metrics.spend);
      agg.spend += spend;
      agg.impressions += num(r.metrics.impressions);
      agg.clicks += num(r.metrics.clicks);
      agg.conversions += num(r.metrics.conversions);
      agg.reach += num(r.metrics.reach);
      agg.frequency += num(r.metrics.frequency);
      // purchase_roas is a ratio (revenue/spend); convert back to revenue.
      agg.revenue += num(r.metrics.roas) * spend;
    }
    const list = Array.from(map.values());
    for (const a of list) {
      a.ctr = a.impressions > 0 ? (a.clicks / a.impressions) * 100 : 0;
      a.cpc = a.clicks > 0 ? a.spend / a.clicks : 0;
      a.cpm = a.impressions > 0 ? (a.spend / a.impressions) * 1000 : 0;
      a.roas = a.spend > 0 ? a.revenue / a.spend : 0;
    }
    list.sort((x, y) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "name") {
        return dir * x.campaignName.localeCompare(y.campaignName);
      }
      return (
        dir *
        (num((x as unknown as Record<string, number>)[sortKey]) -
          num((y as unknown as Record<string, number>)[sortKey]))
      );
    });
    return list;
  }, [rows, accountFilter, sortKey, sortDir]);

  const totals = useMemo(() => {
    return aggregated.reduce(
      (acc, r) => ({
        spend: acc.spend + r.spend,
        impressions: acc.impressions + r.impressions,
        clicks: acc.clicks + r.clicks,
        conversions: acc.conversions + r.conversions,
      }),
      { spend: 0, impressions: 0, clicks: 0, conversions: 0 }
    );
  }, [aggregated]);

  function setDays(v: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("days", v);
    router.push(`/dashboard/reports/meta?${params.toString()}`);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  }

  function cellFor(key: SortKey, r: AggRow): string {
    switch (key) {
      case "name":
        return r.campaignName;
      case "spend":
        return fmtMoney(r.spend);
      case "impressions":
        return fmtNum(r.impressions);
      case "clicks":
        return fmtNum(r.clicks);
      case "conversions":
        return fmtNum(r.conversions);
      case "ctr":
        return fmtPct(r.ctr);
      case "cpc":
        return fmtMoney(r.cpc);
      case "cpm":
        return fmtMoney(r.cpm);
      case "roas":
        return fmtRoas(r.roas);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={accountFilter} onValueChange={setAccountFilter}>
          <SelectTrigger className="h-8 w-52 text-xs">
            <SelectValue placeholder="All accounts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All accounts</SelectItem>
            {accounts.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(days)} onValueChange={setDays}>
          <SelectTrigger className="h-8 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["7", "30", "90"].map((d) => (
              <SelectItem key={d} value={d}>
                Last {d} days
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total spend", value: fmtMoney(totals.spend) },
          { label: "Impressions", value: fmtNum(totals.impressions) },
          { label: "Clicks", value: fmtNum(totals.clicks) },
          { label: "Conversions", value: fmtNum(totals.conversions) },
        ].map((k) => (
          <Card key={k.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {k.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="pt-6">
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : aggregated.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <p className="font-medium">No campaign data yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Connect a Meta ad account and run a sync to see campaign
                performance here.
              </p>
              <Button asChild variant="outline" className="mt-4">
                <a href="/dashboard/connections">Go to Connections</a>
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {COLUMNS.map((c) => (
                    <TableHead key={c.key} className={c.numeric ? "text-right" : ""}>
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={cn(
                          "inline-flex items-center gap-1 hover:text-foreground",
                          c.numeric && "flex-row-reverse"
                        )}
                      >
                        {c.label}
                        {sortKey === c.key ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : (
                            <ArrowDown className="h-3 w-3" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {aggregated.map((r) => (
                  <TableRow key={`${r.accountName}::${r.campaignId}`}>
                    {COLUMNS.map((c) => (
                      <TableCell
                        key={c.key}
                        className={cn(c.numeric && "text-right tabular-nums")}
                      >
                        {c.key === "name" ? (
                          <div>
                            <p className="font-medium">{r.campaignName}</p>
                            <Badge variant="secondary" className="mt-0.5 text-[10px]">
                              {r.accountName}
                            </Badge>
                          </div>
                        ) : (
                          cellFor(c.key, r)
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
