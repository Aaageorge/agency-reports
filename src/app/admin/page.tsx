import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin, adminDb } from "@/lib/admin";
import { checkEnv } from "@/lib/env-check";
import { logAudit } from "@/lib/audit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  checkEnv();
  const admin = await requireAdmin();
  void logAudit({
    actorId: admin.id,
    actorEmail: admin.email ?? null,
    action: "admin_access",
    targetType: "admin_dashboard",
  });
  const db = adminDb();

  const [
    { count: userCount },
    { count: clientCount },
    { count: publishedCount },
    { count: activeSubCount },
    { data: subscriptions },
  ] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }),
    db.from("clients").select("id", { count: "exact", head: true }),
    db.from("clients").select("id", { count: "exact", head: true }).eq("is_published", true),
    db.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
    db.from("subscriptions").select("agency_id, plan, status"),
  ]);

  const planByUser = new Map(
    (subscriptions ?? []).map((s) => [s.agency_id as string, `${s.plan} (${s.status})`])
  );

  const { data: usersPage } = await db.auth.admin.listUsers({ perPage: 200 });
  const authUsers = usersPage?.users ?? [];

  const { data: profiles } = await db
    .from("profiles")
    .select("id, agency_name, role, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  const profileById = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  const rows = authUsers
    .map((u) => {
      const p = profileById.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        name: (p?.agency_name as string) || "—",
        role: (p?.role as string) ?? "user",
        plan: planByUser.get(u.id) ?? "free",
        createdAt: u.created_at,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Platform overview — admins only.</p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="https://dashboard.tawk.to"
            target="_blank"
            rel="noreferrer"
            className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent"
          >
            Tawk.to Dashboard ↗
          </a>
          <Link href="/dashboard" className="text-sm text-primary hover:underline">
            ← Back to app
          </Link>
        </div>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total users</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{userCount ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active subscriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{activeSubCount ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Clients</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{clientCount ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Published reports</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{publishedCount ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-base">Recent signups</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {rows.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.email}</p>
                  <p className="truncate text-xs text-muted-foreground">{r.name}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-muted-foreground">
                  <span>{r.plan}</span>
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </li>
            ))}
            {rows.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">No signups yet.</li>
            )}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Users</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Email</th>
                  <th className="pb-3 pr-4 font-medium">Agency</th>
                  <th className="pb-3 pr-4 font-medium">Plan</th>
                  <th className="pb-3 pr-4 font-medium">Role</th>
                  <th className="pb-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-3 pr-4">{r.email}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{r.name}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{r.plan}</td>
                    <td className="py-3 pr-4">
                      <Badge variant={r.role === "admin" ? "default" : "secondary"}>{r.role}</Badge>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
