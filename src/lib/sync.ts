import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptSecret, encryptSecret } from "@/lib/token-crypto";
import type { IntegrationRow, IntegrationPlatform } from "@/lib/integrations";

// Server-only sync engine. Callers must pass a Supabase client that may write
// integrations/integration_metrics_daily/sync_runs (user client for manual
// syncs, service client for cron).

export interface SyncableIntegration extends IntegrationRow {
  access_token: string | null;
  refresh_token: string | null;
}

export interface SyncResult {
  rowsWritten: number;
  expired?: boolean;
  error?: string;
}

const GRAPH = "https://graph.facebook.com/v21.0";
const DAY_MS = 24 * 60 * 60 * 1000;

function dateRange(): { since: string; until: string } {
  const until = new Date();
  const since = new Date(until.getTime() - 6 * DAY_MS); // last 7 days incl. today
  return {
    since: since.toISOString().slice(0, 10),
    until: until.toISOString().slice(0, 10),
  };
}

function isAuthError(platform: IntegrationPlatform, status: number, data: unknown): boolean {
  if (status === 401) return true;
  const err = (data as { error?: { code?: number; status?: string; message?: string } })?.error;
  if (platform === "meta_ads" || platform === "facebook_page" || platform === "instagram") {
    return err?.code === 190 || err?.code === 102;
  }
  // Google
  return err?.status === "UNAUTHENTICATED" || err?.status === "PERMISSION_DENIED";
}

const FETCH_TIMEOUT_MS = 30_000;

// Best-effort bookkeeping — a failed bookkeeping write must never mask the
// real sync outcome or leave sync_runs stuck in 'running'.
async function safeUpdate(
  supabase: SupabaseClient,
  table: string,
  values: Record<string, unknown>,
  column: string,
  value: string
) {
  try {
    await supabase.from(table).update(values).eq(column, value);
  } catch {
    // ignore — bookkeeping only
  }
}

async function touchIntegration(
  supabase: SupabaseClient,
  integration: SyncableIntegration,
  fields: {
    status?: "active" | "expired" | "error";
    lastSyncStatus: "success" | "error" | "expired";
    rowsWritten?: number;
    error?: string;
  }
) {
  await safeUpdate(
    supabase,
    "integrations",
    {
      ...(fields.status ? { status: fields.status } : {}),
      last_sync_at: new Date().toISOString(),
      last_sync_status: fields.lastSyncStatus,
      last_rows_written: fields.rowsWritten ?? 0,
      last_sync_error: fields.error ? fields.error.slice(0, 500) : null,
      updated_at: new Date().toISOString(),
    },
    "id",
    integration.id
  );
}

async function markExpired(
  supabase: SupabaseClient,
  integration: SyncableIntegration,
  runId: string,
  message: string
): Promise<SyncResult> {
  await touchIntegration(supabase, integration, {
    status: "expired",
    lastSyncStatus: "expired",
    error: message,
  });
  await safeUpdate(
    supabase,
    "sync_runs",
    { status: "error", error: message, finished_at: new Date().toISOString() },
    "id",
    runId
  );
  return { rowsWritten: 0, expired: true, error: message };
}

async function failRun(
  supabase: SupabaseClient,
  integration: SyncableIntegration,
  runId: string,
  message: string
): Promise<SyncResult> {
  await touchIntegration(supabase, integration, {
    lastSyncStatus: "error",
    error: message,
  });
  await safeUpdate(
    supabase,
    "sync_runs",
    { status: "error", error: message.slice(0, 500), finished_at: new Date().toISOString() },
    "id",
    runId
  );
  // Transient errors keep status='active' so the next cron retries.
  return { rowsWritten: 0, error: message };
}

// ---------- Meta helpers ----------

interface MetaInsightRow {
  date_start?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  reach?: string;
  actions?: { action_type: string; value: string }[];
}

function actionSum(actions: { action_type: string; value: string }[] | undefined): number {
  if (!actions) return 0;
  return actions
    .filter((a) => /offsite_conversion|purchase|lead/.test(a.action_type))
    .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
}

async function metaGet(path: string, params: Record<string, string>) {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

async function fetchMetaAdsDaily(
  integration: SyncableIntegration,
  token: string
): Promise<{ date: string; metrics: Record<string, number> }[]> {
  const { since, until } = dateRange();
  const account = integration.external_id.startsWith("act_")
    ? integration.external_id
    : `act_${integration.external_id}`;
  const { ok, status, data } = await metaGet(`/${account}/insights`, {
    level: "account",
    time_increment: "1",
    time_range: JSON.stringify({ since, until }),
    fields: "spend,impressions,clicks,reach,actions",
    limit: "500",
    access_token: token,
  });
  if (!ok) {
    const err = new Error(`Meta ads insights failed: ${data?.error?.message ?? status}`);
    (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = status;
    (err as Error & { apiData?: unknown }).apiData = data;
    throw err;
  }
  return ((data.data ?? []) as MetaInsightRow[]).map((row) => ({
    date: row.date_start!,
    metrics: {
      spend: Number(row.spend) || 0,
      impressions: Number(row.impressions) || 0,
      clicks: Number(row.clicks) || 0,
      reach: Number(row.reach) || 0,
      conversions: actionSum(row.actions),
    },
  }));
}

// Page/IG insights return {data:[{name, period, values:[{value, end_time}]}]}
interface MetaMetricSeries {
  name: string;
  values?: { value?: string; end_time?: string }[];
}

async function fetchPageMetric(
  pageId: string,
  token: string,
  candidates: string[]
): Promise<Map<string, number>> {
  // Returns map date -> value for the first candidate metric that works.
  for (const metric of candidates) {
    const { ok, data } = await metaGet(`/${pageId}/insights`, {
      metric,
      period: "day",
      since: dateRange().since,
      until: dateRange().until,
      access_token: token,
    });
    if (ok && Array.isArray(data.data) && data.data.length > 0) {
      const series = (data.data as MetaMetricSeries[]).find((s) => s.name === metric) ?? data.data[0];
      const map = new Map<string, number>();
      for (const v of series.values ?? []) {
        if (v.end_time) map.set(v.end_time.slice(0, 10), Number(v.value) || 0);
      }
      return map;
    }
  }
  return new Map();
}

async function fetchFacebookPageDaily(
  integration: SyncableIntegration,
  token: string
): Promise<{ date: string; metrics: Record<string, number> }[]> {
  const pageId = integration.external_id;
  const today = dateRange().until;

  const [impressions, engagement, newFollowers, profile] = await Promise.all([
    fetchPageMetric(pageId, token, ["page_impressions", "page_impressions_unique", "page_media_view"]),
    fetchPageMetric(pageId, token, ["page_post_engagements", "page_actions_post_reactions_total"]),
    fetchPageMetric(pageId, token, ["page_fan_adds", "page_follows"]),
    metaGet(`/${pageId}`, { fields: "fan_count", access_token: token }),
  ]);

  const fanCount = profile.ok ? Number(profile.data?.fan_count) || 0 : 0;
  const dates = new Set<string>([
    ...Array.from(impressions.keys()),
    ...Array.from(engagement.keys()),
    ...Array.from(newFollowers.keys()),
  ]);
  if (fanCount > 0) dates.add(today);

  return Array.from(dates).sort().map((date) => ({
    date,
    metrics: {
      impressions: impressions.get(date) ?? 0,
      engagement: engagement.get(date) ?? 0,
      new_followers: newFollowers.get(date) ?? 0,
      followers: date === today ? fanCount : 0,
    },
  }));
}

async function fetchInstagramDaily(
  integration: SyncableIntegration,
  token: string
): Promise<{ date: string; metrics: Record<string, number> }[]> {
  const igId = integration.external_id;
  const metricMap: Record<string, string> = {
    reach: "reach",
    follower_count: "followers",
    profile_views: "profile_views",
    accounts_engaged: "engagement",
    impressions: "impressions",
  };

  const series = new Map<string, Map<string, number>>(); // metric -> date -> value
  for (const metric of Object.keys(metricMap)) {
    const { ok, data } = await metaGet(`/${igId}/insights`, {
      metric,
      period: "day",
      since: dateRange().since,
      until: dateRange().until,
      access_token: token,
    });
    if (!ok || !Array.isArray(data.data) || data.data.length === 0) continue; // skip unavailable
    const s = (data.data as MetaMetricSeries[])[0];
    const map = new Map<string, number>();
    for (const v of s?.values ?? []) {
      if (v.end_time) map.set(v.end_time.slice(0, 10), Number(v.value) || 0);
    }
    series.set(metric, map);
  }

  const dates = new Set<string>();
  series.forEach((m) => m.forEach((_, d) => dates.add(d)));
  return Array.from(dates).sort().map((date) => {
    const metrics: Record<string, number> = {};
    for (const [metric, key] of Object.entries(metricMap)) {
      const v = series.get(metric)?.get(date);
      if (v !== undefined) metrics[key] = v;
    }
    return { date, metrics };
  });
}

// ---------- GA4 ----------

async function refreshGa4Token(
  supabase: SupabaseClient,
  integration: SyncableIntegration
): Promise<string> {
  if (!integration.refresh_token) throw new Error("No refresh token — reconnect GA4");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: decryptSecret(integration.refresh_token),
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    const err = new Error(`GA4 token refresh failed: ${data?.error ?? "unknown"}`);
    (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = res.status;
    (err as Error & { apiData?: unknown }).apiData = data;
    throw err;
  }
  const expiresAt = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000).toISOString();
  const updates: Record<string, string> = {
    access_token: encryptSecret(data.access_token),
    token_expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  };
  if (data.refresh_token) updates.refresh_token = encryptSecret(data.refresh_token);
  await supabase.from("integrations").update(updates).eq("id", integration.id);
  return data.access_token;
}

async function fetchGa4Daily(
  supabase: SupabaseClient,
  integration: SyncableIntegration
): Promise<{ date: string; metrics: Record<string, number> }[]> {
  let token: string;
  const expiresAt = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : 0;
  if (expiresAt < Date.now() + 60_000) {
    token = await refreshGa4Token(supabase, integration);
  } else {
    token = decryptSecret(integration.access_token!);
  }

  const propertyId = integration.external_id.replace(/^properties\//, "");
  const { since, until } = dateRange();
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      body: JSON.stringify({
        dateRanges: [{ startDate: since, endDate: until }],
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "sessions" },
          { name: "totalUsers" },
          { name: "screenPageViews" },
          { name: "conversions" },
        ],
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(`GA4 report failed: ${data?.error?.message ?? res.status}`);
    (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = res.status;
    (err as Error & { apiData?: unknown }).apiData = data;
    throw err;
  }

  const rows: {
    dimensionValues?: { value: string }[];
    metricValues?: { value: string }[];
  }[] = data.rows ?? [];
  return rows.map((row) => {
    const d = row.dimensionValues?.[0]?.value ?? "";
    const date = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    const m = (row.metricValues ?? []).map((v) => Number(v.value) || 0);
    return {
      date,
      metrics: {
        sessions: m[0] ?? 0,
        users: m[1] ?? 0,
        pageviews: m[2] ?? 0,
        conversions: m[3] ?? 0,
      },
    };
  });
}

// ---------- Main entry ----------

export async function syncIntegration(
  supabase: SupabaseClient,
  integration: SyncableIntegration
): Promise<SyncResult> {
  // Close zombie 'running' rows left by killed/timed-out executions.
  try {
    await supabase
      .from("sync_runs")
      .update({
        status: "error",
        error: "Timed out — previous run never finished",
        finished_at: new Date().toISOString(),
      })
      .eq("integration_id", integration.id)
      .eq("status", "running")
      .lt("started_at", new Date(Date.now() - 15 * 60 * 1000).toISOString());
  } catch {
    // best-effort cleanup only
  }

  let runId: string;
  try {
    const { data: run, error: runError } = await supabase
      .from("sync_runs")
      .insert({ integration_id: integration.id, status: "running" })
      .select("id")
      .single();
    if (runError || !run?.id) {
      return {
        rowsWritten: 0,
        error: `Failed to create sync run: ${runError?.message ?? "unknown"}`,
      };
    }
    runId = run.id as string;
  } catch (e) {
    return { rowsWritten: 0, error: e instanceof Error ? e.message : "Failed to create sync run" };
  }

  try {
    if (!integration.access_token) throw new Error("No access token stored");
    const token = decryptSecret(integration.access_token);

    let daily: { date: string; metrics: Record<string, number> }[];
    switch (integration.platform) {
      case "meta_ads":
        daily = await fetchMetaAdsDaily(integration, token);
        break;
      case "facebook_page":
        daily = await fetchFacebookPageDaily(integration, token);
        break;
      case "instagram":
        daily = await fetchInstagramDaily(integration, token);
        break;
      case "ga4":
        daily = await fetchGa4Daily(supabase, integration);
        break;
      default:
        throw new Error(`Unknown platform: ${integration.platform}`);
    }

    if (daily.length > 0) {
      const { error } = await supabase.from("integration_metrics_daily").upsert(
        daily.map((d) => ({
          integration_id: integration.id,
          agency_id: integration.agency_id,
          client_id: integration.client_id,
          date: d.date,
          metrics: d.metrics,
        })),
        { onConflict: "integration_id,date" }
      );
      if (error) throw new Error(`DB write failed: ${error.message}`);
    }

    await safeUpdate(
      supabase,
      "sync_runs",
      {
        status: "success",
        finished_at: new Date().toISOString(),
        rows_written: daily.length,
      },
      "id",
      runId
    );
    await touchIntegration(supabase, integration, {
      status: "active",
      lastSyncStatus: "success",
      rowsWritten: daily.length,
    });

    return { rowsWritten: daily.length };
  } catch (e) {
    const err = e as Error & { apiStatus?: number; apiData?: unknown };
    const message = err.message ?? "Sync failed";
    if (isAuthError(integration.platform, err.apiStatus ?? 0, err.apiData)) {
      return markExpired(supabase, integration, runId, "Token expired or revoked — reconnect this account");
    }
    return failRun(supabase, integration, runId, message);
  }
}
