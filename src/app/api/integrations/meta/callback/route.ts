import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { rateLimit, authLimiter } from "@/lib/rate-limit";
import {
  verifyOAuthState,
  exchangeCodeForToken,
  clearStateCookie,
} from "@/lib/meta-oauth";
import { exchangeLongLivedToken, discoverMetaAccounts, MetaError } from "@/lib/meta";
import { encryptToken } from "@/lib/token-crypto";
import { getAgencyContext, canWrite } from "@/lib/team";

export const dynamic = "force-dynamic";

const PICKER_TTL_MS = 15 * 60 * 1000; // 15 minutes to pick accounts

function fail(origin: string, reason: string) {
  const res = NextResponse.redirect(
    `${origin}/dashboard/connections?meta_error=${encodeURIComponent(reason)}`
  );
  clearStateCookie(res);
  return res;
}

// GET /api/integrations/meta/callback?code=...&state=...
// Exchanges the code, extends to a long-lived token, discovers the user's
// Meta assets, stores them (encrypted) in a picker session, then sends the
// user back to /dashboard/connections to choose what to connect.
export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, authLimiter);
  if (limited) return limited;

  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const verified = verifyOAuthState(
    state,
    request.cookies.get("meta_oauth_state")?.value ?? null
  );
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (oauthError) {
    return fail(origin, `Meta authorization was ${oauthError}.`);
  }
  if (!verified || !user || verified.userId !== user.id) {
    return fail(origin, "Invalid or expired OAuth state — please try again.");
  }
  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return fail(origin, "Viewers have read-only access.");
  }
  if (!code) {
    return fail(origin, "Missing authorization code.");
  }

  try {
    const redirectUri = `${origin}/api/integrations/meta/callback`;
    const { accessToken } = await exchangeCodeForToken(code, redirectUri);
    console.log("[meta-oauth] code exchanged for token");

    // Extend the ~1h user token to a ~60-day long-lived token.
    let longLived = accessToken;
    let expiresAt: string | null = null;
    try {
      const exchanged = await exchangeLongLivedToken(accessToken);
      longLived = exchanged.accessToken;
      expiresAt = new Date(
        Date.now() + Math.min(exchanged.expiresIn, 59 * 24 * 3600) * 1000
      ).toISOString();
    } catch {
      // Extension is best-effort — short-lived token still works for discovery.
    }

    const discovered = await discoverMetaAccounts(longLived);
    console.log(
      `[meta-oauth] discovered ${discovered.accounts.length} accounts`
    );
    if (discovered.accounts.length === 0) {
      return fail(origin, "No ad accounts, Pages or Instagram accounts found.");
    }

    // Persist the picker payload encrypted; tokens never touch the client.
    const payload = encryptToken(
      JSON.stringify({
        token: longLived,
        tokenExpiresAt: expiresAt,
        tokenOwner: discovered.tokenOwner,
        accounts: discovered.accounts,
      })
    );

    const service = createServiceClient();
    const { data: session, error } = await service
      .from("integration_picker_sessions")
      .insert({
        agency_id: teamCtx.agencyId,
        provider: "meta",
        payload,
        expires_at: new Date(Date.now() + PICKER_TTL_MS).toISOString(),
      })
      .select("id")
      .single();

    if (error || !session?.id) {
      console.error("[meta-oauth] picker session insert failed:", error);
      const detail = error?.message ?? "unknown";
      const hint = /relation .* does not exist|42P01|schema cache/i.test(detail)
        ? " — run supabase/connect-accounts.sql in the Supabase SQL editor"
        : "";
      return fail(origin, `Could not start account picker${hint}`);
    }

    const res = NextResponse.redirect(
      `${origin}/dashboard/connections?meta_picker=${session.id}`
    );
    clearStateCookie(res);
    return res;
  } catch (e) {
    const msg =
      e instanceof MetaError || e instanceof Error ? e.message : "OAuth failed";
    return fail(origin, msg.slice(0, 200));
  }
}
