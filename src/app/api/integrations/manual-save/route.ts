import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/token-crypto";
import { requireUserId, type IntegrationPlatform } from "@/lib/integrations";

// Manual token mode: paste a Meta user access token (e.g. from Graph API
// Explorer) instead of completing OAuth. Works without META_APP_SECRET.
//
// POST { access_token }                        → returns discoverable accounts
// POST { access_token, selections: [...] }    → saves selected integrations

const GRAPH = "https://graph.facebook.com/v21.0";
const SCOPES = "manual_token";
// Graph Explorer short-lived tokens last ~1-2h; mark expiry conservatively.
const MANUAL_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

async function graphGet(path: string, params: Record<string, string>) {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString());
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

interface Selection {
  type: "meta_ads" | "facebook_page" | "instagram";
  id: string;
  name?: string;
  client_id?: string | null;
}

export async function POST(request: Request) {
  const agencyId = await requireUserId();
  if (!agencyId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.TOKEN_ENCRYPTION_KEY) {
    return NextResponse.json({ error: "TOKEN_ENCRYPTION_KEY is not configured" }, { status: 500 });
  }

  const body = (await request.json()) as {
    access_token?: string;
    selections?: Selection[];
  };
  const accessToken = (body.access_token ?? "").trim();
  if (!accessToken) {
    return NextResponse.json({ error: "access_token is required" }, { status: 400 });
  }

  // Validate the token and discover accounts.
  const me = await graphGet("/me", { fields: "id,name", access_token: accessToken });
  if (!me.ok || me.data?.error) {
    return NextResponse.json(
      { error: `Invalid Meta token: ${me.data?.error?.message ?? "request failed"}` },
      { status: 400 }
    );
  }

  const [adAccountsRes, pagesRes] = await Promise.all([
    graphGet("/me/adaccounts", {
      fields: "account_id,name,currency,timezone_name",
      limit: "100",
      access_token: accessToken,
    }),
    graphGet("/me/accounts", {
      fields: "id,name,access_token",
      limit: "100",
      access_token: accessToken,
    }),
  ]);

  const adAccounts = (adAccountsRes.data?.data ?? []) as Record<string, string>[];
  const pages = (pagesRes.data?.data ?? []) as { id: string; name: string; access_token?: string }[];

  // ---- List mode: no selections → return picker items ----
  if (!Array.isArray(body.selections) || body.selections.length === 0) {
    const items: {
      key: string;
      type: IntegrationPlatform;
      id: string;
      name: string;
      detail?: string;
    }[] = [];
    for (const a of adAccounts) {
      items.push({
        key: `meta_ads:${a.account_id}`,
        type: "meta_ads",
        id: a.account_id,
        name: a.name,
        detail: [a.currency, a.timezone_name].filter(Boolean).join(" · ") || "Ad account",
      });
    }
    for (const page of pages.slice(0, 50)) {
      items.push({
        key: `facebook_page:${page.id}`,
        type: "facebook_page",
        id: page.id,
        name: page.name,
        detail: "Facebook Page",
      });
      try {
        const ig = await graphGet(`/${page.id}`, {
          fields: "instagram_business_account{id,username}",
          access_token: page.access_token || accessToken,
        });
        const igAcct = ig.data?.instagram_business_account;
        if (igAcct?.id) {
          items.push({
            key: `instagram:${igAcct.id}`,
            type: "instagram",
            id: igAcct.id,
            name: igAcct.username ? `@${igAcct.username}` : "Instagram",
            detail: `Instagram · ${page.name}`,
          });
        }
      } catch {
        // skip pages without IG
      }
    }
    return NextResponse.json({ token_owner: me.data?.name ?? null, accounts: items });
  }

  // ---- Save mode ----
  const supabase = createClient();
  const selections = body.selections;

  const clientIds = Array.from(new Set(selections.map((s) => s.client_id).filter(Boolean))) as string[];
  if (clientIds.length > 0) {
    const { data: owned } = await supabase
      .from("clients")
      .select("id")
      .eq("agency_id", agencyId)
      .in("id", clientIds);
    const ownedSet = new Set((owned ?? []).map((c) => c.id));
    for (const cid of clientIds) {
      if (!ownedSet.has(cid)) {
        return NextResponse.json({ error: "Invalid client assignment" }, { status: 400 });
      }
    }
  }

  const expiresAt = new Date(Date.now() + MANUAL_TOKEN_TTL_MS).toISOString();
  const adAccountById = new Map(adAccounts.map((a) => [a.account_id, a]));
  const pageById = new Map(pages.map((p) => [p.id, p]));

  const rows: Record<string, unknown>[] = [];
  for (const sel of selections) {
    const clientId = sel.client_id ?? null;
    const name = sel.name?.trim() || undefined;
    if (sel.type === "meta_ads") {
      const acct = adAccountById.get(sel.id);
      rows.push({
        agency_id: agencyId,
        client_id: clientId,
        platform: "meta_ads",
        external_id: sel.id,
        account_name: name ?? acct?.name ?? `Ad account ${sel.id}`,
        access_token: encryptSecret(accessToken),
        token_expires_at: expiresAt,
        scopes: SCOPES,
        status: "active",
        metadata: {
          manual: true,
          currency: acct?.currency,
          timezone_name: acct?.timezone_name,
        },
      });
    } else if (sel.type === "facebook_page") {
      const page = pageById.get(sel.id);
      // Prefer the page access token when available; fall back to user token.
      const tokenForPage = page?.access_token || accessToken;
      rows.push({
        agency_id: agencyId,
        client_id: clientId,
        platform: "facebook_page",
        external_id: sel.id,
        account_name: name ?? page?.name ?? `Page ${sel.id}`,
        access_token: encryptSecret(tokenForPage),
        token_expires_at: expiresAt,
        scopes: SCOPES,
        status: "active",
        metadata: { manual: true },
      });
    } else if (sel.type === "instagram") {
      // IG rows use the linked page's token; find the owning page.
      let pageToken = accessToken;
      let pageName: string | undefined;
      for (const page of pages) {
        try {
          const ig = await graphGet(`/${page.id}`, {
            fields: "instagram_business_account{id}",
            access_token: page.access_token || accessToken,
          });
          if (ig.data?.instagram_business_account?.id === sel.id) {
            pageToken = page.access_token || accessToken;
            pageName = page.name;
            break;
          }
        } catch {
          // continue
        }
      }
      rows.push({
        agency_id: agencyId,
        client_id: clientId,
        platform: "instagram",
        external_id: sel.id,
        account_name: name ?? (sel.id ? `@${sel.id}` : "Instagram"),
        access_token: encryptSecret(pageToken),
        token_expires_at: expiresAt,
        scopes: SCOPES,
        status: "active",
        metadata: { manual: true, page_name: pageName },
      });
    }
  }

  if (rows.length === 0) {
    return NextResponse.json({ error: "No valid accounts selected" }, { status: 400 });
  }

  const { error } = await supabase
    .from("integrations")
    .upsert(rows, { onConflict: "agency_id,platform,external_id" });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: saved } = await supabase
    .from("integrations")
    .select("id, external_id, platform, client_id")
    .eq("agency_id", agencyId)
    .in(
      "external_id",
      rows.map((r) => String(r.external_id))
    );
  const wanted = new Set(rows.map((r) => `${r.platform}:${r.external_id}`));
  for (const s of saved ?? []) {
    if (wanted.has(`${s.platform}:${s.external_id}`)) {
      await supabase
        .from("integration_metrics_daily")
        .update({ client_id: s.client_id })
        .eq("integration_id", s.id);
    }
  }

  return NextResponse.json({ saved: rows.length });
}
