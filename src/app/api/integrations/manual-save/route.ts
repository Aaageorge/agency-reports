import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { encryptToken, decryptToken } from "@/lib/token-crypto";
import {
  probeToken,
  exchangeLongLivedToken,
  discoverMetaAccounts,
  MetaError,
} from "@/lib/meta";
import { parseBody, manualSaveBody } from "@/lib/validation";
import {
  getPlanLimits,
  platformFamily,
  effectivePlanId,
  PLAN_HIERARCHY,
} from "@/lib/plan-access";
import { getAgencyContext, canWrite } from "@/lib/team";

// POST /api/integrations/manual-save
//
// Discovery mode:  { accessToken }                    → probe + list accounts
// Save mode:       { platform, externalId, accountName, clientId, accountToken }
//                  → exchange token (meta_ads), encrypt, UPSERT. NO auto-sync.

const PLATFORM_DAYS: Record<string, number | null> = {
  meta_ads: null, // auto-expands 7→365 on sync
  facebook_page: 30,
  instagram: 30,
};

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }
  const agencyId = teamCtx.agencyId;

  if (!process.env.TOKEN_ENCRYPTION_KEY) {
    return NextResponse.json(
      { error: "TOKEN_ENCRYPTION_KEY is not configured on the server" },
      { status: 500 }
    );
  }

  const parsed = await parseBody(request, manualSaveBody);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  // ---------- OAuth picker session resolution ----------
  // When sessionId is provided, the access token comes from the encrypted
  // server-side picker payload — the client never sees it.
  let sessionToken: string | null = null;
  let sessionAccounts:
    | {
        key: string;
        platform: string;
        externalId: string;
        name?: string;
        detail?: string;
        token: string;
      }[]
    | null = null;

  if (body.sessionId) {
    const service0 = createServiceClient();
    const { data: sess } = await service0
      .from("integration_picker_sessions")
      .select("id, agency_id, provider, payload, expires_at")
      .eq("id", body.sessionId)
      .maybeSingle();
    if (
      !sess ||
      sess.agency_id !== agencyId ||
      sess.provider !== "meta" ||
      new Date(sess.expires_at).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: "Picker session expired — reconnect with Meta." },
        { status: 410 }
      );
    }
    try {
      const payload = JSON.parse(decryptToken(sess.payload)) as {
        token: string;
        tokenExpiresAt?: string | null;
        accounts: {
          key: string;
          platform: string;
          externalId: string;
          name?: string;
          detail?: string;
          token: string;
        }[];
      };
      sessionToken = payload.token;
      sessionAccounts = payload.accounts ?? [];
    } catch {
      return NextResponse.json(
        { error: "Could not read picker session" },
        { status: 500 }
      );
    }
  }

  const accessToken = (body.accessToken ?? sessionToken ?? "").trim();
  if (!accessToken) {
    return NextResponse.json(
      { error: "accessToken or sessionId is required" },
      { status: 400 }
    );
  }

  // ---------- Discovery mode ----------
  if (!body.externalId) {
    // OAuth picker session: return the already-discovered accounts (tokens
    // stripped — they stay server-side in the session payload).
    if (sessionAccounts) {
      return NextResponse.json({
        tokenOwner: null,
        accounts: sessionAccounts.map((a) => ({
          key: a.key,
          platform: a.platform,
          externalId: a.externalId,
          name: a.name,
        })),
      });
    }
    try {
      await probeToken(accessToken);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "invalid";
      return NextResponse.json(
        { error: msg === "TOKEN_EXPIRED" ? "Token expired — generate a fresh one." : `Invalid Meta token: ${msg}` },
        { status: 400 }
      );
    }
    try {
      const result = await discoverMetaAccounts(accessToken);
      return NextResponse.json(result);
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof MetaError ? e.message : "Could not list accounts" },
        { status: 502 }
      );
    }
  }

  // ---------- Save mode ----------
  const platform = (body.platform ?? "").trim();
  const externalId = body.externalId.trim();
  if (!platform || !externalId) {
    return NextResponse.json({ error: "platform and externalId are required" }, { status: 400 });
  }
  if (!(platform in PLATFORM_DAYS)) {
    return NextResponse.json({ error: `Unsupported platform: ${platform}` }, { status: 400 });
  }

  // ---------- Plan platform-family enforcement ----------
  // Free tier = Meta family only; paid tiers = all families.
  {
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("plan, status")
      .eq("agency_id", agencyId)
      .maybeSingle();
    const planKey = effectivePlanId(sub);
    const limits = getPlanLimits(planKey);
    const newFamily = platformFamily(platform);

    // Free tier: hard-block non-Meta families.
    if ((PLAN_HIERARCHY[planKey] ?? 0) === 0 && newFamily !== "meta") {
      return NextResponse.json(
        { error: "The Free plan supports Meta only. Upgrade to Pro for all platforms." },
        { status: 403 }
      );
    }

    // General family-count check for any plan with a finite limit.
    if (limits.platforms < 4) {
      const serviceCheck = createServiceClient();
      const { data: existing } = await serviceCheck
        .from("integrations")
        .select("platform")
        .eq("agency_id", agencyId);
      const families = new Set(
        (existing ?? []).map((r: { platform: string }) => platformFamily(r.platform))
      );
      const isReconnect = (existing ?? []).some(
        (r: { platform: string; external_id?: string }) =>
          r.platform === platform
      );
      if (!families.has(newFamily) && !isReconnect && families.size >= limits.platforms) {
        return NextResponse.json(
          { error: `Your plan allows ${limits.platforms} platform${limits.platforms === 1 ? "" : "s"}. Upgrade to connect more.` },
          { status: 403 }
        );
      }
    }
  }

  // Validate client ownership when assigning.
  if (body.clientId) {
    const { data: client } = await supabase
      .from("clients")
      .select("id")
      .eq("id", body.clientId)
      .eq("agency_id", agencyId)
      .maybeSingle();
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
  }

  // Token to store: explicit accountToken wins, then the OAuth session's
  // per-account token, then the user/pasted token.
  const sessionAcct = sessionAccounts?.find(
    (a) => a.platform === platform && a.externalId === externalId
  );
  const tokenToStore = (
    body.accountToken ??
    sessionAcct?.token ??
    accessToken
  ).trim();

  let encrypted: string;
  let expiresAt: string | null = null;
  let storedTokenForProbe = tokenToStore;

  if (platform === "meta_ads") {
    // Exchange the short user token for a ~60-day long-lived one.
    try {
      const exchanged = await exchangeLongLivedToken(tokenToStore);
      storedTokenForProbe = exchanged.accessToken;
      expiresAt = new Date(
        Date.now() + Math.min(exchanged.expiresIn, 59 * 24 * 3600) * 1000
      ).toISOString();
      encrypted = encryptToken(storedTokenForProbe);
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Could not extend token" },
        { status: 400 }
      );
    }
  } else {
    // Page/IG tokens derived from a long-lived user token don't expire.
    encrypted = encryptToken(tokenToStore);
  }

  // Sanity-probe the token we're about to store.
  try {
    await probeToken(storedTokenForProbe);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "probe failed";
    return NextResponse.json(
      { error: msg === "TOKEN_EXPIRED" ? "Token expired — generate a fresh one." : `Token check failed: ${msg}` },
      { status: 400 }
    );
  }

  const service = createServiceClient();
  const { data: saved, error } = await service
    .from("integrations")
    .upsert(
      {
        agency_id: agencyId,
        client_id: body.clientId ?? null,
        platform,
        external_id: externalId,
        account_name: body.accountName?.trim() || null,
        access_token: encrypted,
        token_expires_at: expiresAt,
        status: "active",
        metadata: { manual: true, window: PLATFORM_DAYS[platform] },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "agency_id,platform,external_id" }
    )
    .select("id, platform, external_id, account_name, client_id, token_expires_at, status")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, integration: saved });
}
