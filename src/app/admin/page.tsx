import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { getAdminOverview } from "@/lib/admin-queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MrrChart, PlanChart, SignupsChart } from "@/components/admin-charts";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin",
};

export const dynamic = "force-dynamic";

function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "green" | "amber" | "red";
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold tracking-tight">{value}</p>
        {sub && (
          <p
            className={cn(
              "mt-1 text-xs",
              tone === "green" && "text-emerald-600",
              tone === "amber" && "text-amber-600",
              tone === "red" && "text-red-600",
              !tone && "text-muted-foreground"
            )}
          >
            {sub}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function describeAction(a: { action: string; actor_email: string | null; details: unknown }) {
  const actor = a.actor_email ?? "system";
  const details = (a.details ?? {}) as Record<string, unknown>;
  switch (a.action) {
    case "admin_access":
      return `${actor} opened the admin dashboard`;
    case "admin_access_denied":
      return `Blocked admin access attempt: ${actor}`;
    case "checkout_initiated":
      return `${actor} started checkout (${details.plan ?? "unknown plan"})`;
    case "subscription_created":
      return `${actor} subscribed (${details.plan ?? "plan"})`;
    case "subscription_updated":
      return `${actor} subscription updated`;
    case "subscription_cancelled":
      return `${actor} subscription cancelled`;
    case "payment_failed":
      return `Payment failed for ${actor}`;
    case "trial_extended":
      return `Trial extended +14d for ${actor}`;
    case "subscription_reactivated":
      return `${actor} subscription reactivated`;
    case "role_promoted":
      return `${actor} promoted a user to admin`;
    case "role_demoted":
      return `${actor} demoted an admin`;
    case "sync_rerun":
      return `${actor} re-ran a failed sync`;
    default:
      return `${a.action} — ${actor}`;
  }
}

export default async function AdminOverviewPage() {
  const admin = await requireAdmin();
  void logAudit({
    actorId: admin.id,
    actorEmail: admin.email ?? null,
    action: "admin_access",
    targetType: "admin_dashboard",
  });

  const o = await getAdminOverview();

  const churnTone =
    o.churnRate == null ? undefined : o.churnRate < 5 ? "green" : o.churnRate <= 10 ? "amber" : "red";
  const syncTone =
    o.syncHealth == null ? undefined : o.syncHealth >= 95 ? "green" : o.syncHealth >= 80 ? "amber" : "red";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">Platform health at a glance.</p>
        </div>
        <a
          href="https://dashboard.tawk.to"
          target="_blank"
          rel="noreferrer"
          className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent"
        >
          Tawk.to Dashboard ↗
        </a>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <KpiCard label="MRR" value={`$${o.mrr.toLocaleString()}`} sub="Active subscriptions" />
        <KpiCard
          label="Active Subscribers"
          value={String(o.activeSubscribers)}
          sub={`trialing: ${o.trialingCount}`}
        />
        <KpiCard
          label="Total Signups"
          value={String(o.totalSignups)}
          sub={`+${o.signupsToday} today`}
        />
        <KpiCard label="Active Clients" value={String(o.activeClients)} />
        <KpiCard
          label="Churn Rate"
          value={o.churnRate == null ? "—" : `${o.churnRate.toFixed(1)}%`}
          sub="cancellations this month"
          tone={churnTone}
        />
        <KpiCard
          label="Sync Health"
          value={o.syncHealth == null ? "—" : `${o.syncHealth.toFixed(1)}%`}
          sub="successful syncs · 24h"
          tone={syncTone}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Signups — last 30 days</CardTitle>
          </CardHeader>
          <CardContent>
            <SignupsChart data={o.signupsSeries} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">New MRR — last 6 months</CardTitle>
          </CardHeader>
          <CardContent>
            <MrrChart data={o.mrrSeries} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Plan distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <PlanChart data={o.planDistribution} />
          </CardContent>
        </Card>
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent activity</CardTitle>
          <Link href="/admin/audit" className="text-sm text-primary hover:underline">
            View all →
          </Link>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {o.recentActivity.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-3 text-sm">
                <p className="min-w-0 truncate">{describeAction(a)}</p>
                <span className="ml-4 shrink-0 text-xs text-muted-foreground">
                  {new Date(a.created_at).toLocaleString()}
                </span>
              </li>
            ))}
            {o.recentActivity.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">No activity yet.</li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
