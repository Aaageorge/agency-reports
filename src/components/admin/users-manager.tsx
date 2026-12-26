"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  ShieldCheck,
  ShieldOff,
  Eye,
  X,
  Users as UsersIcon,
  AlertTriangle,
  Unlock,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import type { AdminUserRow } from "@/lib/admin-queries";
import { cn } from "@/lib/utils";

type SortKey = "agencyName" | "email" | "role" | "plan" | "status" | "createdAt" | "lastLoginAt";
const PAGE_SIZE = 50;

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  trialing: "secondary",
  past_due: "destructive",
  cancelled: "outline",
  none: "outline",
};

function fmtDate(d: string | null) {
  return d ? new Date(d).toLocaleDateString() : "Never";
}

export function UsersManager({ users }: { users: AdminUserRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const [pendingRole, setPendingRole] = useState<{ user: AdminUserRow; role: "user" | "admin" } | null>(null);
  const [detail, setDetail] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plans = useMemo(() => Array.from(new Set(users.map((u) => u.plan))).sort(), [users]);
  const statuses = useMemo(() => Array.from(new Set(users.map((u) => u.status))).sort(), [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (planFilter !== "all" && u.plan !== planFilter) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (q && !(`${u.email} ${u.agencyName}`.toLowerCase().includes(q))) return false;
      return true;
    });
    rows = [...rows].sort((a, b) => {
      const av = (a[sortKey] ?? "") as string;
      const bv = (b[sortKey] ?? "") as string;
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return rows;
  }, [users, query, roleFilter, planFilter, statusFilter, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  }

  async function confirmRoleChange() {
    if (!pendingRole) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${pendingRole.user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: pendingRole.role }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      setPendingRole(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function unblockUser(u: AdminUserRow) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unblock" }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const header = "Agency,Email,Role,Plan,Status,Joined,Last Login";
    const lines = filtered.map((u) =>
      [u.agencyName, u.email, u.role, u.plan, u.status, u.createdAt, u.lastLoginAt ?? ""].join(",")
    );
    const blob = new Blob([header + "\n" + lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `admin-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function SortHeader({ label, k, className }: { label: string; k: SortKey; className?: string }) {
    return (
      <th className={cn("pb-3 pr-4 font-medium", className)}>
        <button
          type="button"
          onClick={() => toggleSort(k)}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          {label}
          {sortKey === k ? (
            sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
          ) : (
            <ArrowUpDown className="h-3 w-3 opacity-40" />
          )}
        </button>
      </th>
    );
  }

  const selectCls =
    "h-9 rounded-lg border bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            className="pl-9"
          />
        </div>
        <select className={selectCls} value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }}>
          <option value="all">All roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
        <select className={selectCls} value={planFilter} onChange={(e) => { setPlanFilter(e.target.value); setPage(0); }}>
          <option value="all">All plans</option>
          {plans.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className={selectCls} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
          <option value="all">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="mr-1.5 h-4 w-4" /> Export CSV
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <SortHeader label="Agency" k="agencyName" />
                  <SortHeader label="Email" k="email" />
                  <SortHeader label="Role" k="role" />
                  <SortHeader label="Plan" k="plan" />
                  <SortHeader label="Status" k="status" />
                  <SortHeader label="Joined" k="createdAt" />
                  <SortHeader label="Last Login" k="lastLoginAt" />
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((u) => (
                  <tr key={u.id} className="border-b transition-colors last:border-0 hover:bg-muted/50 even:bg-muted/20">
                    <td className="py-3 pr-4 font-medium">{u.agencyName}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1.5">
                        {u.email}
                        {u.isSuspicious && (
                          <Badge variant="destructive" title={u.suspiciousReason ?? "Suspicious account"}>
                            <AlertTriangle className="mr-1 h-3 w-3" />
                            suspicious
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant={u.role === "admin" ? "default" : "outline"}>
                        <span className={cn("mr-1.5 h-1.5 w-1.5 rounded-full", u.role === "admin" ? "bg-white" : "bg-slate-400")} />
                        {u.role}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 capitalize">{u.plan}</td>
                    <td className="py-3 pr-4">
                      <Badge variant={STATUS_VARIANT[u.status] ?? "outline"} className="capitalize">
                        {u.status === "none" ? "free" : u.status}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">{fmtDate(u.createdAt)}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{fmtDate(u.lastLoginAt)}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setDetail(u)} aria-label="View details">
                          <Eye className="h-4 w-4" />
                        </Button>
                        {u.abuseBlocked && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => unblockUser(u)}
                            aria-label="Unblock account"
                            title="Unblock account"
                          >
                            <Unlock className="h-4 w-4 text-emerald-600" />
                          </Button>
                        )}
                        {u.role === "admin" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setPendingRole({ user: u, role: "user" })}
                            aria-label="Demote to user"
                          >
                            <ShieldOff className="h-4 w-4 text-amber-600" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setPendingRole({ user: u, role: "admin" })}
                            aria-label="Promote to admin"
                          >
                            <ShieldCheck className="h-4 w-4 text-blue-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <UsersIcon className="h-8 w-8 text-muted-foreground/50" />
              <p className="font-medium">No users match filters</p>
              <p className="text-sm text-muted-foreground">Try adjusting your search or filters.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Role confirmation modal */}
      <Dialog open={!!pendingRole} onOpenChange={(o) => !o && setPendingRole(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingRole?.role === "admin" ? "Promote to admin?" : "Demote to user?"}
            </DialogTitle>
            <DialogDescription>
              {pendingRole?.role === "admin"
                ? `${pendingRole.user.email} will gain full admin access to the dashboard.`
                : `${pendingRole?.user.email ?? ""} will lose admin access immediately.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingRole(null)}>Cancel</Button>
            <Button
              variant={pendingRole?.role === "admin" ? "default" : "destructive"}
              disabled={busy}
              onClick={confirmRoleChange}
            >
              {busy ? "Saving..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail drawer */}
      {detail && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDetail(null)} />
          <div className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l bg-background p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-semibold">User details</h2>
              <Button variant="ghost" size="icon" onClick={() => setDetail(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-muted-foreground">Email</dt><dd className="font-medium">{detail.email}</dd></div>
              <div><dt className="text-muted-foreground">Agency</dt><dd className="font-medium">{detail.agencyName}</dd></div>
              <div><dt className="text-muted-foreground">Role</dt><dd><Badge variant={detail.role === "admin" ? "default" : "outline"}>{detail.role}</Badge></dd></div>
              <div><dt className="text-muted-foreground">Plan</dt><dd className="font-medium capitalize">{detail.plan} ({detail.status})</dd></div>
              <div><dt className="text-muted-foreground">Joined</dt><dd>{fmtDate(detail.createdAt)}</dd></div>
              <div><dt className="text-muted-foreground">Last login</dt><dd>{fmtDate(detail.lastLoginAt)}</dd></div>
            </dl>
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-semibold">Clients ({detail.clients.length})</h3>
              {detail.clients.length === 0 ? (
                <p className="text-sm text-muted-foreground">No clients yet.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {detail.clients.map((c) => (
                    <li key={c.id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className="truncate">{c.name}</span>
                      <Badge variant={c.is_published ? "default" : "outline"} className="ml-2 shrink-0">
                        {c.is_published ? "Published" : "Draft"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
