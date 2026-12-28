import { adminDb } from "@/lib/admin";

const PLAN_PRICE: Record<string, number> = { pro: 29, agency: 49 };

export interface AdminOverview {
  mrr: number;
  activeSubscribers: number;
  trialingCount: number;
  totalSignups: number;
  signupsToday: number;
  activeClients: number;
  churnRate: number | null;
  syncHealth: number | null;
  signupsSeries: { date: string; count: number }[];
  mrrSeries: { month: string; mrr: number }[];
  planDistribution: { name: string; value: number }[];
  recentActivity: {
    id: string;
    action: string;
    actor_email: string | null;
    created_at: string;
    details: unknown;
  }[];
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const db = adminDb();
  const now = Date.now();
  const dayMs = 86400_000;
  const since24 = new Date(now - dayMs).toISOString();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [profilesRes, clientsRes, subsRes, syncRes, auditRes] = await Promise.all([
    db.from("profiles").select("id, created_at"),
    db.from("clients").select("id", { count: "exact", head: true }),
    db.from("subscriptions").select("agency_id, plan, status, created_at, updated_at"),
    db.from("sync_runs").select("status, started_at").gte("started_at", since24),
    db
      .from("audit_log")
      .select("id, action, actor_email, created_at, details")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const profiles = profilesRes.data ?? [];
  const subs = subsRes.data ?? [];
  const syncRuns = syncRes.data ?? [];

  const activeSubs = subs.filter((s) => s.status === "active");
  const trialing = subs.filter((s) => s.status === "trialing");
  const mrr = activeSubs.reduce((sum, s) => sum + (PLAN_PRICE[s.plan as string] ?? 0), 0);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const signupsToday = profiles.filter((p) => p.created_at >= todayStart.toISOString()).length;

  const cancelledThisMonth = subs.filter(
    (s) => s.status === "cancelled" && s.updated_at >= monthStart.toISOString()
  ).length;
  const churnDenominator = activeSubs.length + cancelledThisMonth;
  const churnRate = churnDenominator > 0 ? (cancelledThisMonth / churnDenominator) * 100 : null;

  const syncTotal = syncRuns.length;
  const syncOk = syncRuns.filter((r) => r.status === "success").length;
  const syncHealth = syncTotal > 0 ? (syncOk / syncTotal) * 100 : null;

  // Signups per day, last 30 days
  const dayBuckets = new Map<string, number>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now - i * dayMs).toISOString().slice(0, 10);
    dayBuckets.set(d, 0);
  }
  for (const p of profiles) {
    const d = p.created_at?.slice(0, 10);
    if (d && dayBuckets.has(d)) dayBuckets.set(d, (dayBuckets.get(d) ?? 0) + 1);
  }
  const signupsSeries = Array.from(dayBuckets.entries()).map(([date, count]) => ({ date, count }));

  // New MRR added per month, last 6 months (subscriptions created that month)
  const monthBuckets = new Map<string, number>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now);
    d.setMonth(d.getMonth() - i);
    monthBuckets.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, 0);
  }
  for (const s of subs) {
    const key = s.created_at?.slice(0, 7);
    if (key && monthBuckets.has(key)) {
      monthBuckets.set(key, (monthBuckets.get(key) ?? 0) + (PLAN_PRICE[s.plan as string] ?? 0));
    }
  }
  const mrrSeries = Array.from(monthBuckets.entries()).map(([month, mrr]) => ({ month, mrr }));

  // Plan distribution across all subscriptions
  const planCounts = new Map<string, number>();
  for (const s of subs) {
    const plan = (s.plan as string) ?? "free";
    planCounts.set(plan, (planCounts.get(plan) ?? 0) + 1);
  }
  const planDistribution = Array.from(planCounts.entries()).map(([name, value]) => ({ name, value }));

  return {
    mrr,
    activeSubscribers: activeSubs.length,
    trialingCount: trialing.length,
    totalSignups: profiles.length,
    signupsToday,
    activeClients: clientsRes.count ?? 0,
    churnRate,
    syncHealth,
    signupsSeries,
    mrrSeries,
    planDistribution,
    recentActivity: auditRes.data ?? [],
  };
}

export interface AdminUserRow {
  id: string;
  email: string;
  agencyName: string;
  role: string;
  plan: string;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  isSuspicious: boolean;
  suspiciousReason: string | null;
  abuseBlocked: boolean;
  clients: { id: string; name: string; is_published: boolean }[];
}

export async function getAdminUsers(): Promise<AdminUserRow[]> {
  const db = adminDb();
  const [{ data: usersPage }, { data: profiles }, { data: subs }, { data: clients }] = await Promise.all([
    db.auth.admin.listUsers({ perPage: 500 }),
    db.from("profiles").select("id, agency_name, role, created_at, is_suspicious, suspicious_reason, abuse_blocked"),
    db.from("subscriptions").select("agency_id, plan, status"),
    db.from("clients").select("id, agency_id, name, is_published"),
  ]);

  const profileById = new Map((profiles ?? []).map((p) => [p.id as string, p]));
  const subByAgency = new Map((subs ?? []).map((s) => [s.agency_id as string, s]));
  const clientsByAgency = new Map<string, { id: string; name: string; is_published: boolean }[]>();
  for (const c of clients ?? []) {
    const list = clientsByAgency.get(c.agency_id as string) ?? [];
    list.push({ id: c.id as string, name: c.name as string, is_published: !!c.is_published });
    clientsByAgency.set(c.agency_id as string, list);
  }

  return (usersPage?.users ?? [])
    .map((u) => {
      const p = profileById.get(u.id);
      const sub = subByAgency.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        agencyName: (p?.agency_name as string) || "—",
        role: (p?.role as string) ?? "user",
        plan: (sub?.plan as string) ?? "free",
        status: (sub?.status as string) ?? "none",
        createdAt: u.created_at,
        lastLoginAt: u.last_sign_in_at ?? null,
        isSuspicious: !!p?.is_suspicious,
        suspiciousReason: (p?.suspicious_reason as string) ?? null,
        abuseBlocked: !!p?.abuse_blocked,
        clients: clientsByAgency.get(u.id) ?? [],
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAdminSubscriptions() {
  const db = adminDb();
  const [{ data: subs }, { data: usersPage }] = await Promise.all([
    db
      .from("subscriptions")
      .select("agency_id, plan, status, current_period_end, stripe_customer_id, stripe_subscription_id, consumed_client_slots, created_at, updated_at")
      .order("created_at", { ascending: false }),
    db.auth.admin.listUsers({ perPage: 500 }),
  ]);
  const emailById = new Map((usersPage?.users ?? []).map((u) => [u.id, u.email ?? ""]));
  return (subs ?? []).map((s) => ({
    ...s,
    email: emailById.get(s.agency_id as string) ?? "—",
  }));
}

export async function getAdminClients() {
  const db = adminDb();
  const { data: clients } = await db
    .from("clients")
    .select(
      "id, name, slug, is_published, deleted_at, created_at, agency_id, profiles!clients_agency_id_fkey(agency_name)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  // integrations.client_id FK is absent on some DBs, so PostgREST can't
  // embed it — fetch and join in code instead.
  const ids = (clients ?? []).map((c) => c.id as string);
  const { data: integrations } = ids.length
    ? await db
        .from("integrations")
        .select("id, client_id, platform, account_name, status, last_sync_at, last_sync_status")
        .in("client_id", ids)
    : { data: [] };

  const byClient = new Map<string, unknown[]>();
  for (const i of integrations ?? []) {
    const cid = i.client_id as string;
    const list = byClient.get(cid) ?? [];
    list.push(i);
    byClient.set(cid, list);
  }

  return (clients ?? []).map((c) => ({
    ...c,
    integrations: byClient.get(c.id as string) ?? [],
  }));
}

export async function getAdminClientDetail(clientId: string) {
  const db = adminDb();
  const [{ data: client }, { data: integrations }] = await Promise.all([
    db
      .from("clients")
      .select("id, name, slug, is_published, deleted_at, primary_color, created_at, agency_id, profiles!clients_agency_id_fkey(agency_name)")
      .eq("id", clientId)
      .maybeSingle(),
    db
      .from("integrations")
      .select("id, platform, account_name, status, last_sync_at, last_sync_status, last_sync_error")
      .eq("client_id", clientId),
  ]);

  // Latest metric snapshot per integration (metrics jsonb, last 30 days)
  const integIds = (integrations ?? []).map((i) => i.id as string);
  const metricsSummary: Record<string, unknown>[] = [];
  if (integIds.length > 0) {
    const { data: metrics } = await db
      .from("integration_metrics_daily")
      .select("integration_id, date, metrics")
      .in("integration_id", integIds)
      .order("date", { ascending: false });
    const seen = new Set<string>();
    for (const m of metrics ?? []) {
      const iid = m.integration_id as string;
      if (seen.has(iid)) continue;
      seen.add(iid);
      metricsSummary.push({ integration_id: iid, date: m.date, metrics: m.metrics });
    }
  }

  return { client, integrations: integrations ?? [], metricsSummary };
}

export async function getAdminSyncRuns() {
  const db = adminDb();
  const { data } = await db
    .from("sync_runs")
    .select(
      "id, integration_id, status, started_at, finished_at, error, rows_written, integrations(platform, account_name, agency_id, client_id, clients(name))"
    )
    .order("started_at", { ascending: false })
    .limit(200);
  return data ?? [];
}

export async function getAdminAuditLog() {
  const db = adminDb();
  const { data } = await db
    .from("audit_log")
    .select("id, actor_id, actor_email, action, target_type, target_id, details, ip_address, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  return data ?? [];
}

export async function getAuditCount24h(): Promise<number> {
  const db = adminDb();
  const since = new Date(Date.now() - 86400_000).toISOString();
  const { count } = await db
    .from("audit_log")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);
  return count ?? 0;
}
