import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/token-crypto";
import {
  requireUserId,
  loadPickerSession,
  consumePickerSession,
  type GooglePickerPayload,
} from "@/lib/integrations";

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";

interface Selection {
  id: string; // "properties/123456789"
  client_id?: string | null;
}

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

  const payload = await loadPickerSession<GooglePickerPayload>(picker_code, agencyId, "google");
  if (!payload) {
    return NextResponse.json({ error: "Picker session expired — please connect again" }, { status: 400 });
  }
  if (!payload.refreshToken) {
    return NextResponse.json(
      { error: "Google did not return a refresh token — please reconnect and approve access" },
      { status: 400 }
    );
  }

  const supabase = createClient();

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
  for (const sel of selections) {
    const prop = payload.properties.find((p) => p.id === sel.id);
    if (!prop) continue;
    rows.push({
      agency_id: agencyId,
      client_id: sel.client_id ?? null,
      platform: "ga4",
      external_id: prop.id,
      account_name: prop.name,
      access_token: encryptSecret(payload.accessToken),
      refresh_token: encryptSecret(payload.refreshToken),
      token_expires_at: payload.expiresAt,
      scopes: SCOPE,
      status: "active",
      metadata: {},
    });
  }

  if (rows.length === 0) {
    return NextResponse.json({ error: "No valid properties selected" }, { status: 400 });
  }

  const { error } = await supabase
    .from("integrations")
    .upsert(rows, { onConflict: "agency_id,platform,external_id" });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Re-tag metrics rows for moved integrations.
  const { data: savedFull } = await supabase
    .from("integrations")
    .select("id, external_id, client_id")
    .eq("agency_id", agencyId)
    .eq("platform", "ga4")
    .in(
      "external_id",
      rows.map((r) => String(r.external_id))
    );
  for (const s of savedFull ?? []) {
    await supabase
      .from("integration_metrics_daily")
      .update({ client_id: s.client_id })
      .eq("integration_id", s.id);
  }

  await consumePickerSession(picker_code, agencyId);
  return NextResponse.json({ saved: rows.length });
}
