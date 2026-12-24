// Meta Graph API helpers (v21.0). Server-only.

const GRAPH = "https://graph.facebook.com/v21.0";
const FETCH_TIMEOUT_MS = 20_000;
const PROBE_TIMEOUT_MS = 10_000;
const MAX_PAGES = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

export class MetaError extends Error {
  apiStatus?: number;
  apiData?: unknown;
  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.apiStatus = status;
    this.apiData = data;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// fetch + JSON with hard timeout and ONE retry (1s backoff) on network/timeout.
// HTTP error responses are returned, not retried.
async function fetchJson(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return { ok: res.ok, status: res.status, data };
    } catch (e) {
      lastError = e;
      const name = (e as Error)?.name ?? "";
      if (name === "TimeoutError" || name === "AbortError") {
        if (attempt === 0) {
          await sleep(1000);
          continue;
        }
        throw new MetaError(`Meta API timed out after ${timeoutMs / 1000}s`);
      }
      if (attempt === 0) {
        await sleep(1000);
        continue;
      }
      throw e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Meta API request failed");
}

export async function metaGet(
  path: string,
  params: Record<string, string>,
  timeoutMs?: number
) {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetchJson(url.toString(), timeoutMs);
  if (!res.ok) {
    const err = (res.data?.error ?? {}) as { message?: string };
    throw new MetaError(
      `Meta API ${path} failed: ${err.message ?? res.status}`,
      res.status,
      res.data
    );
  }
  return res.data;
}

// Follows paging.next until exhausted (bounded by MAX_PAGES).
export async function metaGetAll(
  path: string,
  params: Record<string, string>
): Promise<unknown[]> {
  const rows: unknown[] = [];
  let nextUrl: string | null = `${GRAPH}${path}?${new URLSearchParams(params).toString()}`;
  for (let page = 0; page < MAX_PAGES && nextUrl; page++) {
    const res = await fetchJson(nextUrl);
    if (!res.ok) {
      const err = (res.data?.error ?? {}) as { message?: string };
      throw new MetaError(
        `Meta API ${path} failed: ${err.message ?? res.status}`,
        res.status,
        res.data
      );
    }
    const body = res.data as { data?: unknown[]; paging?: { next?: string } };
    rows.push(...(body.data ?? []));
    nextUrl = body.paging?.next ?? null;
  }
  return rows;
}

// Fast token probe — throws TOKEN_EXPIRED on OAuth error 190.
export async function probeToken(token: string): Promise<void> {
  const url = new URL(`${GRAPH}/me`);
  url.searchParams.set("fields", "id");
  url.searchParams.set("access_token", token);
  const res = await fetchJson(url.toString(), PROBE_TIMEOUT_MS);
  if (!res.ok) {
    const code = (res.data?.error as { code?: number } | undefined)?.code;
    if (code === 190) throw new Error("TOKEN_EXPIRED");
    const msg = (res.data?.error as { message?: string } | undefined)?.message;
    throw new MetaError(`Token probe failed: ${msg ?? res.status}`, res.status, res.data);
  }
}

// Exchange a short-lived user token for a ~60-day long-lived one.
export async function exchangeLongLivedToken(shortToken: string): Promise<{
  accessToken: string;
  expiresIn: number;
}> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID / META_APP_SECRET not configured — cannot extend token");
  }
  const url = new URL(`${GRAPH}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("fb_exchange_token", shortToken);
  const res = await fetchJson(url.toString());
  const data = res.data as { access_token?: string; expires_in?: number; error?: { message?: string } };
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Could not extend token: ${data.error?.message ?? `HTTP ${res.status}`}`
    );
  }
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 60 * 24 * 3600 };
}

export function dateRange(days: number): { since: string; until: string } {
  const until = new Date();
  const since = new Date(until.getTime() - (days - 1) * DAY_MS);
  return {
    since: since.toISOString().slice(0, 10),
    until: until.toISOString().slice(0, 10),
  };
}

// Guarantee one row per date in the window; missing dates get zero metrics.
export function ensureDateCoverage(
  daily: { date: string; metrics: Record<string, number> }[],
  metricKeys: Record<string, number>,
  days: number
): { date: string; metrics: Record<string, number> }[] {
  const { since, until } = dateRange(days);
  const byDate = new Map(daily.map((d) => [d.date, d.metrics]));
  const out: { date: string; metrics: Record<string, number> }[] = [];
  const cursor = new Date(`${since}T00:00:00Z`);
  const end = new Date(`${until}T00:00:00Z`);
  while (cursor <= end) {
    const date = cursor.toISOString().slice(0, 10);
    out.push({ date, metrics: { ...metricKeys, ...(byDate.get(date) ?? {}) } });
    cursor.setTime(cursor.getTime() + DAY_MS);
  }
  return out;
}

const META_ADS_KEYS = { spend: 0, impressions: 0, clicks: 0, reach: 0, conversions: 0 };
const PAGE_KEYS = { impressions: 0, engagement: 0, new_followers: 0, followers: 0 };
const IG_KEYS = { reach: 0, followers: 0, profile_views: 0, engagement: 0, impressions: 0 };

const WINDOW_LADDER = [7, 30, 90, 365];

interface MetaInsightRow {
  date_start?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  reach?: string;
  actions?: { action_type: string; value: string }[];
}

interface MetaCampaignInsightRow extends MetaInsightRow {
  campaign_id?: string;
  campaign_name?: string;
  frequency?: string;
  cpc?: string;
  cpm?: string;
  ctr?: string;
  purchase_roas?: { span?: string; value?: string }[];
}

function actionSum(actions: { action_type: string; value: string }[] | undefined): number {
  if (!actions) return 0;
  return actions
    .filter((a) => /offsite_conversion|purchase|lead/.test(a.action_type))
    .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
}

export interface DailyMetrics {
  date: string;
  metrics: Record<string, number>;
}

export interface DailyResult {
  daily: DailyMetrics[];
  windowUsed: number;
}

// Ads insights with auto-expanding window 7→30→90→365 until rows appear.
export async function fetchMetaAdsDaily(
  adAccountId: string,
  token: string,
  preferredDays?: number | null
): Promise<DailyResult> {
  const account = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const candidates = preferredDays
    ? [preferredDays, ...WINDOW_LADDER.filter((d) => d !== preferredDays)]
    : WINDOW_LADDER;

  for (const days of candidates) {
    const { since, until } = dateRange(days);
    const rows = (await metaGetAll(`/${account}/insights`, {
      level: "account",
      time_increment: "1",
      time_range: JSON.stringify({ since, until }),
      fields: "spend,impressions,clicks,reach,actions",
      limit: "500",
      access_token: token,
    })) as MetaInsightRow[];
    const valid = rows.filter((r) => r.date_start);
    if (valid.length === 0) continue;
    const daily = valid.map((row) => ({
      date: row.date_start!,
      metrics: {
        spend: Number(row.spend) || 0,
        impressions: Number(row.impressions) || 0,
        clicks: Number(row.clicks) || 0,
        reach: Number(row.reach) || 0,
        conversions: actionSum(row.actions),
      },
    }));
    return { daily: ensureDateCoverage(daily, META_ADS_KEYS, days), windowUsed: days };
  }
  const days = preferredDays ?? 7;
  return { daily: ensureDateCoverage([], META_ADS_KEYS, days), windowUsed: days };
}

export interface CampaignDailyRow {
  campaignId: string;
  campaignName: string | null;
  date: string;
  metrics: Record<string, number>;
}

// Campaign-level daily insights. Meta caps insights at ~100k rows; we bound
// pages via metaGetAll's MAX_PAGES. Returns empty array when no data.
export async function fetchCampaignDaily(
  adAccountId: string,
  token: string,
  days: number
): Promise<CampaignDailyRow[]> {
  const account = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const { since, until } = dateRange(days);
  const rows = (await metaGetAll(`/${account}/insights`, {
    level: "campaign",
    time_increment: "1",
    time_range: JSON.stringify({ since, until }),
    fields:
      "campaign_id,campaign_name,spend,impressions,clicks,reach,frequency,cpc,cpm,ctr,actions,purchase_roas",
    limit: "500",
    access_token: token,
  })) as MetaCampaignInsightRow[];

  const out: CampaignDailyRow[] = [];
  for (const row of rows) {
    if (!row.campaign_id || !row.date_start) continue;
    const impressions = Number(row.impressions) || 0;
    const clicks = Number(row.clicks) || 0;
    const spend = Number(row.spend) || 0;
    const roasEntry = Array.isArray(row.purchase_roas)
      ? row.purchase_roas.find((p) => p?.value !== undefined)
      : undefined;
    out.push({
      campaignId: row.campaign_id,
      campaignName: row.campaign_name ?? null,
      date: row.date_start,
      metrics: {
        spend,
        impressions,
        clicks,
        reach: Number(row.reach) || 0,
        conversions: actionSum(row.actions),
        frequency: Number(row.frequency) || 0,
        // Prefer Meta's own computed values when present; fall back to derived.
        cpc: Number(row.cpc) || (clicks > 0 ? spend / clicks : 0),
        cpm: Number(row.cpm) || (impressions > 0 ? (spend / impressions) * 1000 : 0),
        ctr: Number(row.ctr) || (impressions > 0 ? (clicks / impressions) * 100 : 0),
        roas: Number(roasEntry?.value) || 0,
      },
    });
  }
  return out;
}

interface MetaMetricSeries {
  name: string;
  values?: { value?: string; end_time?: string }[];
}

async function fetchPageMetric(
  objectId: string,
  token: string,
  candidates: string[],
  days: number
): Promise<Map<string, number>> {
  const { since, until } = dateRange(days);
  for (const metric of candidates) {
    try {
      const data = await metaGet(`/${objectId}/insights`, {
        metric,
        period: "day",
        since,
        until,
        access_token: token,
      });
      const list = (data.data as MetaMetricSeries[] | undefined) ?? [];
      if (list.length === 0) continue;
      const series = list.find((s) => s.name === metric) ?? list[0];
      const map = new Map<string, number>();
      for (const v of series.values ?? []) {
        if (v.end_time) map.set(v.end_time.slice(0, 10), Number(v.value) || 0);
      }
      return map;
    } catch {
      continue; // metric not available for this object — try next candidate
    }
  }
  return new Map();
}

export async function fetchPageDaily(
  pageId: string,
  token: string,
  days: number
): Promise<DailyResult> {
  const { until } = dateRange(days);
  const [impressions, engagement, newFollowers, profile] = await Promise.all([
    fetchPageMetric(pageId, token, ["page_impressions", "page_impressions_unique", "page_media_view"], days),
    fetchPageMetric(pageId, token, ["page_post_engagements", "page_actions_post_reactions_total"], days),
    fetchPageMetric(pageId, token, ["page_fan_adds", "page_follows"], days),
    metaGet(`/${pageId}`, { fields: "fan_count", access_token: token }).catch(() => null),
  ]);

  const fanCount = profile ? Number((profile as { fan_count?: number }).fan_count) || 0 : 0;
  const dates = new Set<string>([
    ...Array.from(impressions.keys()),
    ...Array.from(engagement.keys()),
    ...Array.from(newFollowers.keys()),
  ]);
  if (fanCount > 0) dates.add(until);

  const daily = Array.from(dates).sort().map((date) => ({
    date,
    metrics: {
      impressions: impressions.get(date) ?? 0,
      engagement: engagement.get(date) ?? 0,
      new_followers: newFollowers.get(date) ?? 0,
      followers: date === until ? fanCount : 0,
    },
  }));
  return { daily: ensureDateCoverage(daily, PAGE_KEYS, days), windowUsed: days };
}

export async function fetchInstagramDaily(
  igId: string,
  token: string,
  days: number
): Promise<DailyResult> {
  const { since, until } = dateRange(days);
  const metricMap: Record<string, string> = {
    reach: "reach",
    follower_count: "followers",
    profile_views: "profile_views",
    accounts_engaged: "engagement",
    impressions: "impressions",
  };

  const series = new Map<string, Map<string, number>>();
  for (const metric of Object.keys(metricMap)) {
    try {
      const data = await metaGet(`/${igId}/insights`, {
        metric,
        period: "day",
        since,
        until,
        access_token: token,
      });
      const list = (data.data as MetaMetricSeries[] | undefined) ?? [];
      if (list.length === 0) continue;
      const map = new Map<string, number>();
      for (const v of list[0]?.values ?? []) {
        if (v.end_time) map.set(v.end_time.slice(0, 10), Number(v.value) || 0);
      }
      series.set(metric, map);
    } catch {
      continue;
    }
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
  return { daily: ensureDateCoverage(daily, IG_KEYS, days), windowUsed: days };
}

// Discover ad accounts / pages / IG accounts for a user token (Quick Connect).
export async function discoverMetaAccounts(token: string) {
  const [me, adAccounts, pages] = await Promise.all([
    metaGet("/me", { fields: "id,name", access_token: token }).catch(() => null),
    metaGet("/me/adaccounts", {
      fields: "account_id,name,currency,timezone_name",
      limit: "100",
      access_token: token,
    }).catch(() => ({ data: [] })),
    metaGet("/me/accounts", {
      fields: "id,name,access_token,instagram_business_account{id,username}",
      limit: "100",
      access_token: token,
    }).catch(() => ({ data: [] })),
  ]);

  const accounts: {
    key: string;
    platform: "meta_ads" | "facebook_page" | "instagram";
    externalId: string;
    name: string;
    detail?: string;
    token: string; // token to store for this account type
  }[] = [];

  const adList = ((adAccounts as { data?: Record<string, string>[] }).data ?? []);
  for (const a of adList) {
    accounts.push({
      key: `meta_ads:${a.account_id}`,
      platform: "meta_ads",
      externalId: a.account_id ?? "",
      name: a.name ?? `Ad account ${a.account_id}`,
      detail: [a.currency, a.timezone_name].filter(Boolean).join(" · ") || "Ad account",
      token,
    });
  }

  const pageList = ((pages as { data?: { id: string; name: string; access_token?: string; instagram_business_account?: { id: string; username?: string } }[] }).data ?? []);
  for (const page of pageList.slice(0, 50)) {
    const pageToken = page.access_token || token;
    accounts.push({
      key: `facebook_page:${page.id}`,
      platform: "facebook_page",
      externalId: page.id,
      name: page.name,
      detail: "Facebook Page",
      token: pageToken,
    });
    const ig = page.instagram_business_account;
    if (ig?.id) {
      accounts.push({
        key: `instagram:${ig.id}`,
        platform: "instagram",
        externalId: ig.id,
        name: ig.username ? `@${ig.username}` : "Instagram",
        detail: `Instagram · ${page.name}`,
        token: pageToken,
      });
    }
  }

  return {
    tokenOwner: (me as { name?: string } | null)?.name ?? null,
    accounts,
  };
}
