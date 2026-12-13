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
  windowUsed?: number;
  expired?: boolean;
  error?: string;
}

const GRAPH = "https://graph.facebook.com/v21.0";
const DAY_MS = 24 * 60 * 60 * 1000;

function dateRange(days = 7): { since: string; until: string } {
  const until = new Date();
  const since = new Date(until.getTime() - (days - 1) * DAY_MS);
  return {
    since: since.toISOString().slice(0, 10),
    until: until.toISOString().slice(0, 10),
  };
}

// Metric keys written per platform — used to zero-fill days with no data so
// every date in the window gets a row (UI shows "Synced N days" honestly).
const PLATFORM_METRIC_KEYS: Record<IntegrationPlatform, Record<string, number>> = {
  meta_ads: { spend: 0, impressions: 0, clicks: 0, reach: 0, conversions: 0 },
  facebook_page: { impressions: 0, engagement: 0, new_followers: 0, followers: 0 },
  instagram: { reach: 0, followers: 0, profile_views: 0, engagement: 0, impressions: 0 },
  ga4: { sessions: 0, users: 0, pageviews: 0, conversions: 0 },
};

// Guarantee one row per date in [since, until]; missing dates get zero metrics.
function ensureDateCoverage(
  daily: { date: string; metrics: Record<string, number> }[],
  platform: IntegrationPlatform,
  days: number
): { date: string; metrics: Record<string, number> }[] {
  const { since, until } = dateRange(days);
  const byDate = new Map(daily.map((d) => [d.date, d.metrics]));
  const out: { date: string; metrics: Record<string, number> }[] = [];
  const cursor = new Date(`${since}T00:00:00Z`);
  const end = new Date(`${until}T00:00:00Z`);
  while (cursor <= end) {
    const date = cursor.toISOString().slice(0, 10);
    out.push({ date, metrics: { ...PLATFORM_METRIC_KEYS[platform], ...(byDate.get(date) ?? {}) } });
    cursor.setTime(cursor.getTime() + DAY_MS);
  }
  return out;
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

const FETCH_TIMEOUT_MS = 20_000;
const PROBE_TIMEOUT_MS = 10_000;
const MAX_PAGES = 20;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

interface JsonResult {
  ok: boolean;
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
}

// fetch + JSON parse with a hard 30s timeout and ONE retry (1s backoff) for
// network/timeout failures. HTTP error responses are returned, not retried.
async function fetchJson(
  url: string,
  init: RequestInit,
  label: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<JsonResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = (await res.json().catch(() => ({}))) as JsonResult["data"];
      return { ok: res.ok, status: res.status, data };
    } catch (e) {
      lastError = e;
      const name = (e as Error)?.name ?? "";
      const isTimeout = name === "TimeoutError" || name === "AbortError";
      if (attempt === 0) {
        await sleep(1000); // one retry with backoff
        continue;
      }
      if (isTimeout) {
        throw new Error(`${label} timed out after ${timeoutMs / 1000} seconds`);
      }
      throw e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${label} request failed`);
}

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

async function metaGet(
  path: string,
  params: Record<string, string>,
  timeoutMs?: number
) {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return fetchJson(url.toString(), { method: "GET" }, "Meta API request", timeoutMs);
}

// Follows paging.next until exhausted (bounded by MAX_PAGES).
async function metaGetAll(
  path: string,
  params: Record<string, string>
): Promise<JsonResult & { data: unknown[] }> {
  const rows: unknown[] = [];
  let nextUrl: string | null = `${GRAPH}${path}?${new URLSearchParams(params).toString()}`;
  for (let page = 0; page < MAX_PAGES && nextUrl; page++) {
    const res = await fetchJson(nextUrl, { method: "GET" }, "Meta API request");
    if (!res.ok) return { ...res, data: rows };
    const body = res.data as { data?: unknown[]; paging?: { next?: string } };
    rows.push(...(body.data ?? []));
    nextUrl = body.paging?.next ?? null;
  }
  return { ok: true, status: 200, data: rows };
}

const WINDOW_LADDER = [7, 30, 90, 365];

function storedWindow(integration: SyncableIntegration): number | null {
  const w = Number((integration.metadata as Record<string, unknown> | null)?.window);
  return Number.isFinite(w) && w >= 7 && w <= 365 ? w : null;
}

interface DailyResult {
  daily: { date: string; metrics: Record<string, number> }[];
  days: number;
}

async function fetchMetaAdsDaily(
  integration: SyncableIntegration,
  token: string
): Promise<DailyResult> {
  const account = integration.external_id.startsWith("act_")
    ? integration.external_id
    : `act_${integration.external_id}`;

  // Auto-expand: start at the stored window (or 7d), grow 7→30→90→365 until
  // insights returns rows. Ad accounts with old data (or none recently) still
  // produce real rows instead of an empty "Synced 0 days".
  const stored = storedWindow(integration);
  const candidates = stored
    ? [stored, ...WINDOW_LADDER.filter((d) => d !== stored)]
    : WINDOW_LADDER;

  for (const days of candidates) {
    const { since, until } = dateRange(days);
    const res = await metaGetAll(`/${account}/insights`, {
      level: "account",
      time_increment: "1",
      time_range: JSON.stringify({ since, until }),
      fields: "spend,impressions,clicks,reach,actions",
      limit: "500",
      access_token: token,
    });
    if (!res.ok) {
      const apiErr = res.data as { error?: { message?: string } };
      const err = new Error(`Meta ads insights failed: ${apiErr?.error?.message ?? res.status}`);
      (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = res.status;
      (err as Error & { apiData?: unknown }).apiData = res.data;
      throw err;
    }
    const rows = (res.data as MetaInsightRow[]).filter((r) => r.date_start);
    if (rows.length === 0) continue; // empty window — try a wider one
    const daily = rows.map((row) => ({
      date: row.date_start!,
      metrics: {
        spend: Number(row.spend) || 0,
        impressions: Number(row.impressions) || 0,
        clicks: Number(row.clicks) || 0,
        reach: Number(row.reach) || 0,
        conversions: actionSum(row.actions),
      },
    }));
    return { daily: ensureDateCoverage(daily, "meta_ads", days), days };
  }
  // No data in any window — still write zero rows for the default window.
  const days = stored ?? 7;
  return { daily: ensureDateCoverage([], "meta_ads", days), days };
}

// Page/IG insights return {data:[{name, period, values:[{value, end_time}]}]}
interface MetaMetricSeries {
  name: string;
  values?: { value?: string; end_time?: string }[];
}

async function fetchPageMetric(
  pageId: string,
  token: string,
  candidates: string[],
  days: number
): Promise<Map<string, number>> {
  // Returns map date -> value for the first candidate metric that works.
  const { since, until } = dateRange(days);
  for (const metric of candidates) {
    const { ok, data } = await metaGet(`/${pageId}/insights`, {
      metric,
      period: "day",
      since,
      until,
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
  token: string,
  days: number
): Promise<DailyResult> {
  const pageId = integration.external_id;
  const today = dateRange(days).until;

  const [impressions, engagement, newFollowers, profile] = await Promise.all([
    fetchPageMetric(pageId, token, ["page_impressions", "page_impressions_unique", "page_media_view"], days),
    fetchPageMetric(pageId, token, ["page_post_engagements", "page_actions_post_reactions_total"], days),
    fetchPageMetric(pageId, token, ["page_fan_adds", "page_follows"], days),
    metaGet(`/${pageId}`, { fields: "fan_count", access_token: token }),
  ]);

  const fanCount = profile.ok ? Number(profile.data?.fan_count) || 0 : 0;
  const dates = new Set<string>([
    ...Array.from(impressions.keys()),
    ...Array.from(engagement.keys()),
    ...Array.from(newFollowers.keys()),
  ]);
  if (fanCount > 0) dates.add(today);

  const daily = Array.from(dates).sort().map((date) => ({
    date,
    metrics: {
      impressions: impressions.get(date) ?? 0,
      engagement: engagement.get(date) ?? 0,
      new_followers: newFollowers.get(date) ?? 0,
      followers: date === today ? fanCount : 0,
    },
  }));
  return { daily: ensureDateCoverage(daily, "facebook_page", days), days };
}

async function fetchInstagramDaily(
  integration: SyncableIntegration,
  token: string,
  days: number
): Promise<DailyResult> {
  const igId = integration.external_id;
  const { since, until } = dateRange(days);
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
      since,
      until,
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
  const daily = Array.from(dates).sort().map((date) => {
    const metrics: Record<string, number> = {};
    for (const [metric, key] of Object.entries(metricMap)) {
      const v = series.get(metric)?.get(date);
      if (v !== undefined) metrics[key] = v;
    }
    return { date, metrics };
  });
  return { daily: ensureDateCoverage(daily, "instagram", days), days };
}

// ---------- GA4 ----------

async function refreshGa4Token(
  supabase: SupabaseClient,
  integration: SyncableIntegration
): Promise<string> {
  if (!integration.refresh_token) throw new Error("No refresh token — reconnect GA4");
  const { ok, status, data } = await fetchJson(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        refresh_token: decryptSecret(integration.refresh_token),
        grant_type: "refresh_token",
      }),
    },
    "GA4 token refresh"
  );
  const accessToken = data.access_token as string | undefined;
  if (!ok || !accessToken) {
    const err = new Error(`GA4 token refresh failed: ${(data.error as string) ?? "unknown"}`);
    (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = status;
    (err as Error & { apiData?: unknown }).apiData = data;
    throw err;
  }
  const expiresAt = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000).toISOString();
  const updates: Record<string, string> = {
    access_token: encryptSecret(accessToken),
    token_expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  };
  if (data.refresh_token) updates.refresh_token = encryptSecret(data.refresh_token as string);
  await supabase.from("integrations").update(updates).eq("id", integration.id);
  return accessToken;
}

async function fetchGa4Daily(
  supabase: SupabaseClient,
  integration: SyncableIntegration,
  days: number
): Promise<DailyResult> {
  let token: string;
  const expiresAt = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : 0;
  if (expiresAt < Date.now() + 60_000) {
    token = await refreshGa4Token(supabase, integration);
  } else {
    token = decryptSecret(integration.access_token!);
  }

  const propertyId = integration.external_id.replace(/^properties\//, "");
  const { since, until } = dateRange(days);
  const { ok, status, data } = await fetchJson(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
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
    },
    "GA4 report request"
  );
  if (!ok) {
    const gaError = (data.error as { message?: string } | undefined)?.message ?? status;
    const err = new Error(`GA4 report failed: ${gaError}`);
    (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = status;
    (err as Error & { apiData?: unknown }).apiData = data;
    throw err;
  }

  const rows = ((data.rows as unknown[] | undefined) ?? []) as {
    dimensionValues?: { value: string }[];
    metricValues?: { value: string }[];
  }[];
  const daily = rows.map((row) => {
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
  return { daily: ensureDateCoverage(daily, "ga4", days), days };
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

    // Fast-path: Meta tokens past their expiry can't succeed — mark expired
    // immediately instead of calling the API. GA4 refreshes via refresh_token.
    if (
      integration.platform !== "ga4" &&
      integration.token_expires_at &&
      new Date(integration.token_expires_at).getTime() < Date.now()
    ) {
      return markExpired(
        supabase,
        integration,
        runId,
        "Token expired — reconnect this account"
      );
    }

    const token = decryptSecret(integration.access_token);

    // Probe the token first — expired/revoked tokens fail fast here with a
    // clear message instead of inside provider-specific calls.
    if (integration.platform !== "ga4") {
      const check = await metaGet("/me", { fields: "id", access_token: token }, PROBE_TIMEOUT_MS);
      if (!check.ok) {
        const err = new Error(
          `Meta token invalid: ${check.data?.error?.message ?? check.status}`
        );
        (err as Error & { apiStatus?: number; apiData?: unknown }).apiStatus = check.status;
        (err as Error & { apiData?: unknown }).apiData = check.data;
        throw err;
      }
    }

    const defaultDays = storedWindow(integration) ?? 7;
    let result: DailyResult;
    switch (integration.platform) {
      case "meta_ads":
        result = await fetchMetaAdsDaily(integration, token);
        break;
      case "facebook_page":
        result = await fetchFacebookPageDaily(integration, token, defaultDays);
        break;
      case "instagram":
        result = await fetchInstagramDaily(integration, token, defaultDays);
        break;
      case "ga4":
        result = await fetchGa4Daily(supabase, integration, defaultDays);
        break;
      default:
        throw new Error(`Unknown platform: ${integration.platform}`);
    }
    const { daily, days: windowUsed } = result;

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

    // Persist the window that produced data so the next sync reuses it.
    await safeUpdate(
      supabase,
      "integrations",
      {
        metadata: {
          ...((integration.metadata as Record<string, unknown> | null) ?? {}),
          window: windowUsed,
        },
      },
      "id",
      integration.id
    );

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

    return { rowsWritten: daily.length, windowUsed };
  } catch (e) {
    const err = e as Error & { apiStatus?: number; apiData?: unknown };
    const message = err.message ?? "Sync failed";
    if (isAuthError(integration.platform, err.apiStatus ?? 0, err.apiData)) {
      return markExpired(supabase, integration, runId, "Token expired or revoked — reconnect this account");
    }
    return failRun(supabase, integration, runId, message);
  }
}
