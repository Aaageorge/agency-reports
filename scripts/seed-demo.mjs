// Seeds a demo client with 30 days of sample analytics.
// Usage: node scripts/seed-demo.mjs <client_id> <supabase_url> <service_role_key>
// Or set env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLIENT_ID

const url = process.env.SUPABASE_URL ?? process.argv[2];
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.argv[3];
const clientId = process.env.CLIENT_ID ?? process.argv[4];

if (!url || !key || !clientId) {
  console.error("Usage: CLIENT_ID=<uuid> SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-demo.mjs");
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
  Prefer: "resolution=merge-duplicates",
};

const SOURCES = [
  ["Organic Search", 0.38],
  ["Paid Social", 0.24],
  ["Direct", 0.18],
  ["Referral", 0.12],
  ["Email", 0.08],
];
const PAGES = [
  ["/", 320],
  ["/services", 210],
  ["/pricing", 140],
  ["/blog/launch", 95],
  ["/about", 70],
  ["/contact", 55],
];

const daily = [];
const breakdown = [];
const today = new Date();

for (let i = 29; i >= 0; i--) {
  const d = new Date(today);
  d.setDate(d.getDate() - i);
  const date = d.toISOString().slice(0, 10);
  const weekend = d.getDay() === 0 || d.getDay() === 6 ? 0.7 : 1;
  const growth = 1 + (29 - i) * 0.015;
  const sessions = Math.round((800 + Math.random() * 400) * weekend * growth);
  const users = Math.round(sessions * 0.72);
  const conversions = Math.round(sessions * (0.02 + Math.random() * 0.02));
  const revenue = +(conversions * (40 + Math.random() * 60)).toFixed(2);

  daily.push({
    client_id: clientId,
    date,
    sessions,
    users,
    pageviews: Math.round(sessions * 2.3),
    conversions,
    revenue,
  });

  let remaining = sessions;
  SOURCES.forEach(([name, share], idx) => {
    const value = idx === SOURCES.length - 1 ? remaining : Math.round(sessions * share);
    remaining -= value;
    breakdown.push({ client_id: clientId, date, kind: "source", name, value: Math.max(value, 0) });
  });
  PAGES.forEach(([name, base]) => {
    breakdown.push({
      client_id: clientId,
      date,
      kind: "page",
      name,
      value: Math.round(base * weekend * growth * (0.8 + Math.random() * 0.4)),
    });
  });
}

async function post(table, rows) {
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    console.error(`${table} failed:`, res.status, await res.text());
    process.exit(1);
  }
  console.log(`${table}: inserted ${rows.length} rows`);
}

await post("metrics_daily", daily);
await post("metrics_breakdown", breakdown);
console.log("Done.");
