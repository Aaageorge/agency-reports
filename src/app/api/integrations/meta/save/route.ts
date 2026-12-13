import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/token-crypto";
import {
  requireUserId,
  loadPickerSession,
  consumePickerSession,
  type MetaPickerPayload,
} from "@/lib/integrations";

interface Selection {
  type: "meta_ads" | "facebook_page" | "instagram";
  id: string;
  client_id?: string | null;
}

const SCOPES =
  "ads_read,read_insights,pages_show_list,pages_read_engagement,instagram_basic,instagram_manage_insights,business_management";

export async function POST(request: Request) {
  const agencyId = await requireUserId();
  if (!agencyId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { picker_code, selections } = (await request.json()) as {
    picker_code?: string;
    selections?: Selection[];
  };
  if (!picker_code || !Array.isArray(selections) || selections.length === 0) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const payload = await loadPickerSession<MetaPickerPayload>(picker_code, agencyId, "meta");
  if (!payload) {
    return NextResponse.json({ error: "Picker session expired — please connect again" }, { status: 400 });
  }

  const supabase = createClient();

  // Validate client assignments belong to this agency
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

  const rows: Record<string, unknown>[] = [];
  const userTokenExp = payload.userTokenExpiresAt;

  for (const sel of selections) {
    const clientId = sel.client_id ?? null;
    if (sel.type === "meta_ads") {
      const acct = payload.adAccounts.find((a) => a.id === sel.id);
      if (!acct) continue;
      rows.push({
        agency_id: agencyId,
        client_id: clientId,
        platform: "meta_ads",
        external_id: acct.id,
        account_name: acct.name,
        access_token: encryptSecret(payload.userToken),
        token_expires_at: userTokenExp,
        scopes: SCOPES,
        status: "active",
        metadata: { currency: acct.currency, timezone_name: acct.timezone_name },
      });
    } else if (sel.type === "facebook_page") {
      const page = payload.pages.find((p) => p.id === sel.id);
      if (!page?.accessToken) continue;
      rows.push({
        agency_id: agencyId,
        client_id: clientId,
        platform: "facebook_page",
        external_id: page.id,
        account_name: page.name,
        access_token: encryptSecret(page.accessToken),
        token_expires_at: userTokenExp,
        scopes: SCOPES,
        status: "active",
        metadata: {},
      });
    } else if (sel.type === "instagram") {
      const page = payload.pages.find((p) => p.instagram?.id === sel.id);
      if (!page?.accessToken || !page.instagram) continue;
      rows.push({
        agency_id: agencyId,
        client_id: clientId,
        platform: "instagram",
        external_id: page.instagram.id,
        account_name: page.instagram.username ? `@${page.instagram.username}` : page.name,
        access_token: encryptSecret(page.accessToken),
        token_expires_at: userTokenExp,
        scopes: SCOPES,
        status: "active",
        metadata: { page_id: page.id, page_name: page.name, ig_username: page.instagram.username },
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

  // If an integration moved to a different client, re-tag its metrics rows.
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

  await consumePickerSession(picker_code, agencyId);
  return NextResponse.json({ saved: rows.length });
}
