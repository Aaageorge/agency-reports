import { NextRequest, NextResponse } from "next/server";
import {
  readOAuthState,
  clearOAuthState,
  createPickerSession,
  type MetaPickerPayload,
} from "@/lib/integrations";

const GRAPH = "https://graph.facebook.com/v21.0";

function connectionsUrl(origin: string, params: Record<string, string>) {
  const url = new URL("/dashboard/connections", origin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

async function graphGet(path: string, params: Record<string, string>) {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message ?? `Meta API error (${res.status})`);
  }
  return data;
}

export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const code = request.nextUrl.searchParams.get("code");
  const stateParam = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");

  const fail = (reason: string) => {
    const res = NextResponse.redirect(connectionsUrl(origin, { meta_error: reason }));
    clearOAuthState(res, "meta");
    return res;
  };

  if (oauthError) return fail(oauthError);
  if (!code || !stateParam) return fail("missing_params");

  const state = readOAuthState(request, "meta");
  if (!state || state.state !== stateParam) return fail("invalid_state");

  // Code exchange requires the app secret. Without it, users can still
  // connect via Manual Token mode on the connections page.
  if (!process.env.META_APP_SECRET) {
    return fail("oauth_requires_secret");
  }

  const clientId = process.env.META_APP_ID!;
  const clientSecret = process.env.META_APP_SECRET!;
  const redirectUri = `${origin}/api/integrations/meta/callback`;

  try {
    // 1) Short-lived token
    const shortRes = await fetch(`${GRAPH}/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        code,
      }),
    });
    const shortData = await shortRes.json();
    if (!shortRes.ok || !shortData.access_token) {
      return fail(shortData?.error?.message ?? "token_exchange_failed");
    }

    // 2) Long-lived token (~60 days)
    const longRes = await fetch(`${GRAPH}/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "fb_exchange_token",
        client_id: clientId,
        client_secret: clientSecret,
        fb_exchange_token: shortData.access_token,
      }),
    });
    const longData = await longRes.json();
    if (!longRes.ok || !longData.access_token) {
      return fail(longData?.error?.message ?? "long_lived_token_failed");
    }
    const userToken = longData.access_token as string;
    const expiresIn = Number(longData.expires_in) || 60 * 24 * 3600;
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    // 3) Picker data: ad accounts + pages (+ linked IG business accounts)
    const [adAccountsData, pagesData] = await Promise.all([
      graphGet("/me/adaccounts", {
        fields: "account_id,name,currency,timezone_name",
        limit: "100",
        access_token: userToken,
      }),
      graphGet("/me/accounts", {
        fields: "id,name,access_token,tasks",
        limit: "100",
        access_token: userToken,
      }),
    ]);

    const pages = (pagesData.data ?? []) as {
      id: string;
      name: string;
      access_token?: string;
    }[];

    const pagesWithIg = await Promise.all(
      pages.map(async (page) => {
        let instagram: { id: string; username?: string } | undefined;
        if (page.access_token) {
          try {
            const ig = await graphGet(`/${page.id}`, {
              fields: "instagram_business_account{id,username}",
              access_token: page.access_token,
            });
            if (ig.instagram_business_account?.id) {
              instagram = {
                id: ig.instagram_business_account.id,
                username: ig.instagram_business_account.username,
              };
            }
          } catch {
            // Page without IG or missing permission — skip gracefully.
          }
        }
        return { ...page, instagram };
      })
    );

    const payload: MetaPickerPayload = {
      userToken,
      userTokenExpiresAt: tokenExpiresAt,
      adAccounts: (adAccountsData.data ?? []).map((a: Record<string, string>) => ({
        id: a.account_id ?? a.id,
        name: a.name,
        currency: a.currency,
        timezone_name: a.timezone_name,
      })),
      pages: pagesWithIg.map((p) => ({
        id: p.id,
        name: p.name,
        accessToken: p.access_token ?? "",
        instagram: p.instagram,
      })),
    };

    const pickerCode = await createPickerSession(state.agencyId, "meta", payload);
    const res = NextResponse.redirect(connectionsUrl(origin, { meta_picker: pickerCode }));
    clearOAuthState(res, "meta");
    return res;
  } catch (e) {
    return fail(e instanceof Error ? e.message.slice(0, 120) : "unknown_error");
  }
}
