import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ParsedRow } from "@/lib/parseFile";
import { parseBody, importBody } from "@/lib/validation";
import { getAgencyContext, canWrite } from "@/lib/team";

function normalize(header: string) {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findCol(row: ParsedRow, candidates: string[]) {
  const keys = Object.keys(row);
  for (const c of candidates) {
    const hit = keys.find((k) => normalize(k) === c);
    if (hit) return hit;
  }
  return null;
}

function toDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const d = new Date(String(value));
  if (isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function toNum(value: unknown): number {
  const n = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return isNaN(n) ? 0 : n;
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id, agency_id")
    .eq("id", params.id)
    .eq("agency_id", teamCtx.agencyId)
    .maybeSingle();
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const parsed = await parseBody(request, importBody);
  if (!parsed.ok) return parsed.response;
  const { rows } = parsed.data as { rows: ParsedRow[] };

  // Flexible column mapping — accepts common GA4/Excel export header names
  const sample = rows[0];
  const col = {
    date: findCol(sample, ["date", "day", "dateyyyymmdd"]),
    sessions: findCol(sample, ["sessions", "session", "visits"]),
    users: findCol(sample, ["users", "totalusers", "uniquepageviewsusers", "newusers"]),
    pageviews: findCol(sample, ["pageviews", "screenpageviews", "views", "pv"]),
    conversions: findCol(sample, ["conversions", "leads", "purchases", "keyevents"]),
    revenue: findCol(sample, ["revenue", "totalrevenue", "purchaseRevenue".toLowerCase()]),
    spend: findCol(sample, ["spend", "cost", "amountspend"]),
    source: findCol(sample, ["source", "sessiondefaultchannelgroup", "channel", "utm_source", "medium"]),
    page: findCol(sample, ["page", "pagepath", "landingpage", "url"]),
  };

  if (!col.date) {
    return NextResponse.json(
      { error: "Could not find a date column. Expected headers like: date, sessions, users, pageviews, conversions, revenue" },
      { status: 400 }
    );
  }

  const daily = new Map<string, Record<string, number>>();
  const breakdown: { client_id: string; date: string; kind: "source" | "page"; name: string; value: number }[] = [];
  let skipped = 0;

  for (const row of rows) {
    const date = toDate(row[col.date!]);
    if (!date) {
      skipped++;
      continue;
    }
    if (!daily.has(date)) {
      daily.set(date, { sessions: 0, users: 0, pageviews: 0, conversions: 0, revenue: 0, spend: 0 });
    }
    const d = daily.get(date)!;
    if (col.sessions) d.sessions += toNum(row[col.sessions]);
    if (col.users) d.users += toNum(row[col.users]);
    if (col.pageviews) d.pageviews += toNum(row[col.pageviews]);
    if (col.conversions) d.conversions += toNum(row[col.conversions]);
    if (col.revenue) d.revenue += toNum(row[col.revenue]);
    if (col.spend) d.spend += toNum(row[col.spend]);

    if (col.source && col.page) {
      // Row carries both breakdown dimensions — rare, but support it
      const s = String(row[col.source] ?? "").trim();
      const p = String(row[col.page] ?? "").trim();
      const val = toNum(col.sessions ? row[col.sessions] : row[col.pageviews ?? col.sessions!]);
      if (s) breakdown.push({ client_id: client.id, date, kind: "source", name: s, value: val });
      if (p) breakdown.push({ client_id: client.id, date, kind: "page", name: p, value: val });
    } else if (col.source) {
      const name = String(row[col.source] ?? "").trim();
      if (name) {
        breakdown.push({
          client_id: client.id,
          date,
          kind: "source",
          name,
          value: toNum(col.sessions ? row[col.sessions] : row[col.pageviews ?? col.sessions!]),
        });
      }
    } else if (col.page) {
      const name = String(row[col.page] ?? "").trim();
      if (name) {
        breakdown.push({
          client_id: client.id,
          date,
          kind: "page",
          name,
          value: toNum(col.pageviews ? row[col.pageviews] : row[col.sessions!]),
        });
      }
    }
  }

  if (daily.size === 0) {
    return NextResponse.json({ error: `No valid rows — ${skipped} rows skipped (bad/missing dates)` }, { status: 400 });
  }

  const { error: dErr } = await supabase.from("metrics_daily").upsert(
    Array.from(daily.entries()).map(([date, m]) => ({
      client_id: client.id,
      agency_id: client.agency_id,
      date,
      ...m,
    })),
    { onConflict: "client_id,date" }
  );
  if (dErr) return NextResponse.json({ error: dErr.message }, { status: 500 });

  if (breakdown.length > 0) {
    const { error: bErr } = await supabase
      .from("metrics_breakdown")
      .upsert(
        breakdown.map((b) => ({ ...b, agency_id: client.agency_id })),
        { onConflict: "client_id,date,kind,name" }
      );
    if (bErr) return NextResponse.json({ error: bErr.message }, { status: 500 });
  }

  const dates = Array.from(daily.keys()).sort();
  return NextResponse.json({
    imported: {
      days: daily.size,
      breakdownRows: breakdown.length,
      skipped,
      from: dates[0] ?? null,
      to: dates[dates.length - 1] ?? null,
      columns: Object.values(col).filter(Boolean),
    },
  });
}
