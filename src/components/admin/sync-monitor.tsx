"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Loader2, RefreshCw, ChevronDown, ChevronRight, Clock, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SyncRun {
  id: string;
  integration_id: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  error: string | null;
  rows_written: number | null;
  integrations:
    | {
        platform: string;
        account_name: string | null;
        client_id: string | null;
        clients: { name: string } | { name: string }[] | null;
      }
    | {
        platform: string;
        account_name: string | null;
        client_id: string | null;
        clients: { name: string } | { name: string }[] | null;
      }[]
    | null;
}

function duration(run: SyncRun) {
  if (!run.finished_at) return "—";
  const ms = new Date(run.finished_at).getTime() - new Date(run.started_at).getTime();
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function clientName(run: SyncRun) {
  const i = Array.isArray(run.integrations) ? run.integrations[0] : run.integrations;
  const c = i?.clients ? (Array.isArray(i.clients) ? i.clients[0] : i.clients) : null;
  return c?.name ?? "—";
}

function platform(run: SyncRun) {
  const i = Array.isArray(run.integrations) ? run.integrations[0] : run.integrations;
  return i?.platform ?? "—";
}

const FILTERS = [
  { key: "failed", label: "Failed" },
  { key: "all", label: "All" },
  { key: "success", label: "Success" },
  { key: "running", label: "Running" },
] as const;

export function SyncMonitor({ runs }: { runs: SyncRun[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("failed");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [rerunning, setRerunning] = useState<Set<string>>(new Set());
  const [rerunMsg, setRerunMsg] = useState<Record<string, string>>({});

  const stats = useMemo(() => {
    const since24 = Date.now() - 86400_000;
    const last24 = runs.filter((r) => new Date(r.started_at).getTime() > since24);
    const ok = last24.filter((r) => r.status === "success").length;
    const lastRun = runs[0]?.started_at ?? null;
    return {
      successRate: last24.length ? Math.round((ok / last24.length) * 1000) / 10 : null,
      failed24: last24.filter((r) => r.status === "error").length,
      lastRun,
    };
  }, [runs]);

  const filtered = useMemo(() => {
    if (filter === "all") return runs;
    if (filter === "failed") return runs.filter((r) => r.status === "error");
    return runs.filter((r) => r.status === filter);
  }, [runs, filter]);

  function toggle(id: string) {
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function rerun(run: SyncRun) {
    setRerunning((s) => new Set(s).add(run.id));
    setRerunMsg((m) => ({ ...m, [run.id]: "Running..." }));
    try {
      const res = await fetch(`/api/admin/sync/${run.id}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      setRerunMsg((m) => ({
        ...m,
        [run.id]: res.ok ? `Done — ${data.rowsWritten ?? 0} rows` : `Failed: ${data.error ?? res.status}`,
      }));
      router.refresh();
    } catch {
      setRerunMsg((m) => ({ ...m, [run.id]: "Failed: network error" }));
    } finally {
      setRerunning((s) => {
        const n = new Set(s);
        n.delete(run.id);
        return n;
      });
    }
  }

  const statCards = [
    {
      label: "Success rate (24h)",
      value: stats.successRate == null ? "—" : `${stats.successRate}%`,
      icon: CheckCircle2,
      tone: stats.successRate == null ? "" : stats.successRate >= 95 ? "text-emerald-600" : "text-red-600",
    },
    {
      label: "Failed (24h)",
      value: String(stats.failed24),
      icon: XCircle,
      tone: stats.failed24 > 0 ? "text-red-600" : "text-emerald-600",
    },
    {
      label: "Last run",
      value: stats.lastRun ? new Date(stats.lastRun).toLocaleString() : "—",
      icon: Clock,
      tone: "",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center gap-3 pt-6">
              <s.icon className={cn("h-5 w-5", s.tone || "text-muted-foreground")} />
              <div>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="text-lg font-bold">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex gap-1 rounded-lg border bg-muted/50 p-1 w-fit">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              filter === f.key ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Sync runs</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto px-6 pb-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="w-8 pb-3" />
                  <th className="pb-3 pr-4 font-medium">Client</th>
                  <th className="pb-3 pr-4 font-medium">Platform</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Duration</th>
                  <th className="pb-3 pr-4 font-medium">When</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const open = expanded.has(r.id);
                  const isRunning = rerunning.has(r.id);
                  return (
                    <Fragment key={r.id}>
                      <tr
                        className={cn(
                          "border-b transition-colors last:border-0 hover:bg-muted/50 even:bg-muted/20",
                          r.status === "error" && "bg-red-50/50 dark:bg-red-950/20"
                        )}
                      >
                        <td className="py-3 pr-1">
                          {r.error && (
                            <button type="button" onClick={() => toggle(r.id)} className="text-muted-foreground hover:text-foreground">
                              {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </button>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-medium">{clientName(r)}</td>
                        <td className="py-3 pr-4 capitalize">{platform(r)}</td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={r.status === "success" ? "default" : r.status === "error" ? "destructive" : "secondary"}
                            className="capitalize"
                          >
                            {r.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-muted-foreground">{duration(r)}</td>
                        <td className="py-3 pr-4 text-muted-foreground">{new Date(r.started_at).toLocaleString()}</td>
                        <td className="py-3">
                          {r.status === "error" && (
                            <Button variant="outline" size="sm" disabled={isRunning} onClick={() => rerun(r)}>
                              {isRunning ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1 h-3.5 w-3.5" />}
                              Re-run
                            </Button>
                          )}
                          {rerunMsg[r.id] && (
                            <span className="ml-2 text-xs text-muted-foreground">{rerunMsg[r.id]}</span>
                          )}
                        </td>
                      </tr>
                      {open && r.error && (
                        <tr className="border-b bg-red-50/30 dark:bg-red-950/10">
                          <td colSpan={7} className="px-10 py-3">
                            <p className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                              <span className="whitespace-pre-wrap">{r.error}</span>
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {filter === "failed" ? "No failed syncs — all clear." : "No sync runs match this filter."}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
