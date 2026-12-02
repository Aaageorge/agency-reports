import { createSign } from "crypto";

export interface Ga4ServiceAccount {
  client_email: string;
  private_key: string;
  [key: string]: unknown;
}

interface Ga4Row {
  dimensionValues?: { value: string }[];
  metricValues?: { value: string }[];
}

interface Ga4ReportResponse {
  rows?: Ga4Row[];
  error?: { message: string };
}

function base64url(input: string | object) {
  const str = typeof input === "string" ? input : JSON.stringify(input);
  return Buffer.from(str).toString("base64url");
}

async function getAccessToken(sa: Ga4ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url({ alg: "RS256", typ: "JWT" });
  const payload = base64url({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/analytics.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const unsigned = `${header}.${payload}`;
  const signature = createSign("RSA-SHA256")
    .update(unsigned)
    .sign(sa.private_key.replace(/\\n/g, "\n"), "base64url");
  const assertion = `${unsigned}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`GA4 auth failed: ${data.error_description ?? data.error ?? "unknown"}`);
  }
  return data.access_token;
}

function ga4Date(value: string) {
  // GA4 returns YYYYMMDD
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

async function runReport(
  token: string,
  propertyId: string,
  dimensions: string[],
  metrics: string[]
): Promise<Ga4Row[]> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        dateRanges: [{ startDate: "30daysAgo", endDate: "today" }],
        dimensions: dimensions.map((name) => ({ name })),
        metrics: metrics.map((name) => ({ name })),
      }),
    }
  );
  const data: Ga4ReportResponse = await res.json();
  if (!res.ok) {
    throw new Error(`GA4 report failed: ${data.error?.message ?? res.statusText}`);
  }
  return data.rows ?? [];
}

export interface Ga4DailyMetrics {
  sessions: number;
  users: number;
  pageviews: number;
  conversions: number;
  revenue: number;
}

export interface Ga4SyncResult {
  daily: Map<string, Ga4DailyMetrics>;
  sources: { date: string; name: string; value: number }[];
  pages: { date: string; name: string; value: number }[];
}

export async function syncGa4(
  propertyId: string,
  serviceAccount: Ga4ServiceAccount
): Promise<Ga4SyncResult> {
  const token = await getAccessToken(serviceAccount);

  const [dailyRows, sourceRows, pageRows] = await Promise.all([
    runReport(token, propertyId, ["date"], ["sessions", "totalUsers", "screenPageViews", "conversions", "totalRevenue"]),
    runReport(token, propertyId, ["date", "sessionDefaultChannelGroup"], ["sessions"]),
    runReport(token, propertyId, ["date", "pagePath"], ["screenPageViews"]),
  ]);

  const daily = new Map<string, Ga4DailyMetrics>();
  for (const row of dailyRows) {
    const date = ga4Date(row.dimensionValues![0].value);
    const m = row.metricValues!.map((v) => Number(v.value) || 0);
    daily.set(date, {
      sessions: m[0],
      users: m[1],
      pageviews: m[2],
      conversions: m[3],
      revenue: m[4],
    });
  }

  const sources = sourceRows.map((row) => ({
    date: ga4Date(row.dimensionValues![0].value),
    name: row.dimensionValues![1].value,
    value: Number(row.metricValues![0].value) || 0,
  }));

  const pages = pageRows.map((row) => ({
    date: ga4Date(row.dimensionValues![0].value),
    name: row.dimensionValues![1].value,
    value: Number(row.metricValues![0].value) || 0,
  }));

  return { daily, sources, pages };
}
