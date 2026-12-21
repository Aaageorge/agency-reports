"use client";

import { useMemo, useState } from "react";
import { Download, ScrollText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface AuditEvent {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: unknown;
  ip_address: string | null;
  created_at: string;
}

export function AuditManager({ events }: { events: AuditEvent[] }) {
  const [actionFilter, setActionFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const actions = useMemo(
    () => Array.from(new Set(events.map((e) => e.action))).sort(),
    [events]
  );

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      const t = new Date(e.created_at).getTime();
      if (from && t < new Date(from).getTime()) return false;
      if (to && t > new Date(to).getTime() + 86400_000) return false;
      return true;
    });
  }, [events, actionFilter, from, to]);

  function exportCsv() {
    const header = "When,Actor,Action,Target Type,Target ID,IP,Details";
    const lines = filtered.map((e) =>
      [
        e.created_at,
        e.actor_email ?? "",
        e.action,
        e.target_type ?? "",
        e.target_id ?? "",
        e.ip_address ?? "",
        JSON.stringify(e.details ?? ""),
      ].join(",")
    );
    const blob = new Blob([header + "\n" + lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `admin-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const selectCls =
    "h-9 rounded-lg border bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className={selectCls} value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
          <option value="all">All actions</option>
          {actions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" aria-label="From date" />
        <span className="text-sm text-muted-foreground">to</span>
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" aria-label="To date" />
        <Button variant="outline" size="sm" onClick={exportCsv} className="ml-auto">
          <Download className="mr-1.5 h-4 w-4" /> Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Events ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto px-6 pb-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">When</th>
                  <th className="pb-3 pr-4 font-medium">Actor</th>
                  <th className="pb-3 pr-4 font-medium">Action</th>
                  <th className="pb-3 pr-4 font-medium">Target</th>
                  <th className="pb-3 pr-4 font-medium">IP</th>
                  <th className="pb-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-b transition-colors last:border-0 hover:bg-muted/50 even:bg-muted/20">
                    <td className="whitespace-nowrap py-3 pr-4 text-muted-foreground">
                      {new Date(e.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4">{e.actor_email || "system"}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">{e.action}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {e.target_type ? `${e.target_type}${e.target_id ? ` · ${String(e.target_id).slice(0, 8)}` : ""}` : "—"}
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">{e.ip_address || "—"}</td>
                    <td className="max-w-[260px] truncate py-3 text-muted-foreground" title={JSON.stringify(e.details)}>
                      {e.details ? JSON.stringify(e.details) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-16 text-center">
                <ScrollText className="h-8 w-8 text-muted-foreground/50" />
                <p className="font-medium">No events match filters</p>
                <p className="text-sm text-muted-foreground">Audit events appear here as admins and billing actions occur.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
