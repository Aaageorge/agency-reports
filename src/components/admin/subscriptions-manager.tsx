"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, CalendarPlus, XCircle, RotateCcw, AlertTriangle, RefreshCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export interface AdminSubRow {
  agency_id: string;
  email: string;
  plan: string;
  status: string;
  current_period_end: string | null;
  stripe_subscription_id: string | null;
  consumed_client_slots?: number | null;
  created_at: string;
  updated_at: string;
}

const STATUS_STYLE: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  trialing: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  past_due: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  incomplete: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

function StatusBadge({ status }: { status: string }) {
  const dot =
    status === "active" ? "bg-emerald-500" :
    status === "trialing" ? "bg-blue-500" :
    status === "cancelled" ? "bg-red-500" :
    status === "past_due" ? "bg-amber-500" : "bg-slate-400";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? STATUS_STYLE.incomplete}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}

export function SubscriptionsManager({ subs }: { subs: AdminSubRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<{
    sub: AdminSubRow;
    action: "extend_trial" | "cancel" | "reactivate" | "reset_slots";
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    return {
      active: subs.filter((s) => s.status === "active").length,
      trialing: subs.filter((s) => s.status === "trialing").length,
      canceledMonth: subs.filter(
        (s) => s.status === "cancelled" && s.updated_at >= monthStart.toISOString()
      ).length,
    };
  }, [subs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subs;
    return subs.filter((s) => s.email.toLowerCase().includes(q) || s.plan.toLowerCase().includes(q));
  }, [subs, query]);

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId: pending.sub.agency_id, action: pending.action }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      setPending(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Active</p><p className="text-3xl font-bold">{stats.active}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Trialing</p><p className="text-3xl font-bold">{stats.trialing}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Canceled this month</p><p className="text-3xl font-bold">{stats.canceledMonth}</p></CardContent></Card>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search by email or plan..." value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">All subscriptions</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto px-6 pb-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">User</th>
                  <th className="pb-3 pr-4 font-medium">Plan</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Started</th>
                  <th className="pb-3 pr-4 font-medium">Renews</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.agency_id} className="border-b transition-colors last:border-0 hover:bg-muted/50 even:bg-muted/20">
                    <td className="py-3 pr-4 font-medium">{s.email}</td>
                    <td className="py-3 pr-4 capitalize">{s.plan}</td>
                    <td className="py-3 pr-4"><StatusBadge status={s.status} /></td>
                    <td className="py-3 pr-4 text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-3">
                      <div className="flex gap-1">
                        {s.status === "trialing" && (
                          <Button variant="ghost" size="sm" onClick={() => setPending({ sub: s, action: "extend_trial" })}>
                            <CalendarPlus className="mr-1 h-4 w-4" /> +14d
                          </Button>
                        )}
                        {s.status === "cancelled" ? (
                          <Button variant="ghost" size="sm" onClick={() => setPending({ sub: s, action: "reactivate" })}>
                            <RotateCcw className="mr-1 h-4 w-4" /> Reactivate
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setPending({ sub: s, action: "cancel" })}>
                            <XCircle className="mr-1 h-4 w-4" /> Cancel
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => setPending({ sub: s, action: "reset_slots" })}>
                          <RefreshCcw className="mr-1 h-4 w-4" /> Reset slots
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="py-12 text-center text-sm text-muted-foreground">No subscriptions found.</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending?.action === "extend_trial"
                ? "Extend trial +14 days?"
                : pending?.action === "reactivate"
                  ? "Reactivate subscription?"
                  : pending?.action === "reset_slots"
                    ? "Reset client slots?"
                    : "Cancel subscription?"}
            </DialogTitle>
            <DialogDescription>
              {pending?.action === "extend_trial"
                ? `${pending.sub.email}'s trial will be extended by 14 days. Stripe is updated first — if it fails, nothing changes.`
                : pending?.action === "reactivate"
                  ? `${pending.sub.email}'s subscription will be reactivated (requires a live Stripe subscription).`
                  : pending?.action === "reset_slots"
                    ? `${pending.sub.email}'s consumed client slots will be reset to their active (non-deleted) client count. Logged in the audit log.`
                    : `${pending?.sub.email ?? ""}'s subscription will be cancelled. Stripe is cancelled first — if it fails, nothing changes.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>Back</Button>
            <Button
              variant={pending?.action === "cancel" ? "destructive" : "default"}
              disabled={busy}
              onClick={confirm}
            >
              {busy ? "Working..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
