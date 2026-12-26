"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Plug, FileText, AlertTriangle, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface IntegrationLite {
  id: string;
  platform: string;
  account_name: string | null;
  status: string;
  last_sync_at: string | null;
  last_sync_status: string | null;
}

interface ClientRow {
  id: string;
  name: string;
  slug: string;
  is_published: boolean;
  deleted_at: string | null;
  created_at: string;
  agency_id: string;
  profiles: { agency_name: string } | { agency_name: string }[] | null;
  integrations: IntegrationLite[] | null;
}

interface Detail {
  client: ClientRow | null;
  integrations: (IntegrationLite & { last_sync_error: string | null })[];
  metricsSummary: { integration_id: string; date: string; metrics: Record<string, unknown> }[];
}

function agencyName(c: ClientRow) {
  const p = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
  return p?.agency_name || "—";
}

function MetricChips({ metrics }: { metrics: Record<string, unknown> }) {
  const entries = Object.entries(metrics ?? {}).slice(0, 6);
  if (entries.length === 0) return <span className="text-muted-foreground">No metrics yet</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {entries.map(([k, v]) => (
        <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-xs">
          {k}: <span className="font-medium">{typeof v === "number" ? v.toLocaleString() : String(v)}</span>
        </span>
      ))}
    </div>
  );
}

export function ClientsManager({ clients }: { clients: ClientRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) => c.name.toLowerCase().includes(q) || agencyName(c).toLowerCase().includes(q)
    );
  }, [clients, query]);

  async function openDetail(id: string) {
    setLoadingDetail(true);
    setDetail(null);
    try {
      const res = await fetch(`/api/admin/clients/${id}`);
      if (res.ok) setDetail(await res.json());
    } finally {
      setLoadingDetail(false);
    }
  }

  async function restoreClient(id: string) {
    setRestoring(true);
    try {
      const res = await fetch(`/api/admin/clients/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (res.ok) {
        setDetail(null);
        router.refresh();
      }
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search client or agency..." value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">All clients</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto px-6 pb-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Client</th>
                  <th className="pb-3 pr-4 font-medium">Agency</th>
                  <th className="pb-3 pr-4 font-medium">Integrations</th>
                  <th className="pb-3 pr-4 font-medium">Last Sync</th>
                  <th className="pb-3 pr-4 font-medium">Report</th>
                  <th className="pb-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const ints = c.integrations ?? [];
                  const lastSync = ints
                    .map((i) => i.last_sync_at)
                    .filter(Boolean)
                    .sort()
                    .pop();
                  return (
                    <tr
                      key={c.id}
                      onClick={() => openDetail(c.id)}
                      className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/50 even:bg-muted/20"
                    >
                      <td className="py-3 pr-4 font-medium">{c.name}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{agencyName(c)}</td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Plug className="h-3.5 w-3.5" /> {ints.length}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {lastSync ? new Date(lastSync).toLocaleString() : "Never"}
                      </td>
                      <td className="py-3 pr-4">
                        {c.deleted_at ? (
                          <Badge variant="destructive">Deleted</Badge>
                        ) : c.is_published ? (
                          <Badge variant="default"><FileText className="mr-1 h-3 w-3" />Published</Badge>
                        ) : (
                          <Badge variant="outline">Draft</Badge>
                        )}
                      </td>
                      <td className="py-3 text-muted-foreground">{c.slug}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-16 text-center">
                <Search className="h-8 w-8 text-muted-foreground/50" />
                <p className="font-medium">No clients match</p>
                <p className="text-sm text-muted-foreground">Try a different search term.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Detail drawer */}
      {(detail || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDetail(null)} />
          <div className="relative z-10 h-full w-full max-w-lg overflow-y-auto border-l bg-background p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{detail?.client?.name ?? "Client"}</h2>
              <Button variant="ghost" size="icon" onClick={() => setDetail(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            {loadingDetail && <p className="text-sm text-muted-foreground">Loading...</p>}
            {detail?.client && (
              <div className="space-y-6">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-muted-foreground">Agency</dt><dd className="font-medium">{agencyName(detail.client)}</dd></div>
                  <div><dt className="text-muted-foreground">Slug</dt><dd className="font-medium">{detail.client.slug}</dd></div>
                  <div><dt className="text-muted-foreground">Report</dt><dd>{detail.client.is_published ? "Published" : "Draft"}</dd></div>
                  <div><dt className="text-muted-foreground">Created</dt><dd>{new Date(detail.client.created_at).toLocaleDateString()}</dd></div>
                  {detail.client.deleted_at && (
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">Deleted at</dt>
                      <dd className="font-medium text-destructive">{new Date(detail.client.deleted_at).toLocaleString()}</dd>
                    </div>
                  )}
                </dl>

                {detail.client.deleted_at && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={restoring}
                    onClick={() => restoreClient(detail.client!.id)}
                  >
                    <RotateCcw className="mr-1 h-4 w-4" />
                    {restoring ? "Restoring…" : "Restore client"}
                  </Button>
                )}

                <div>
                  <h3 className="mb-2 text-sm font-semibold">Integrations ({detail.integrations.length})</h3>
                  {detail.integrations.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No integrations connected.</p>
                  ) : (
                    <ul className="divide-y rounded-lg border">
                      {detail.integrations.map((i) => (
                        <li key={i.id} className="px-3 py-2 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-medium capitalize">{i.platform}</span>
                            <Badge variant={i.last_sync_status === "success" ? "default" : i.last_sync_status === "error" ? "destructive" : "outline"}>
                              {i.last_sync_status ?? i.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {i.account_name ?? "—"} · last sync {i.last_sync_at ? new Date(i.last_sync_at).toLocaleString() : "never"}
                          </p>
                          {i.last_sync_error && (
                            <p className="mt-1 flex items-start gap-1 text-xs text-red-600">
                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {i.last_sync_error}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-semibold">Latest metrics</h3>
                  {detail.metricsSummary.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No metric data yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.metricsSummary.map((m) => (
                        <div key={m.integration_id} className="rounded-lg border p-3">
                          <p className="mb-1.5 text-xs text-muted-foreground">{m.date}</p>
                          <MetricChips metrics={m.metrics} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
