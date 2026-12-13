import { NextRequest, NextResponse } from "next/server";
import {
  readOAuthState,
  clearOAuthState,
  createPickerSession,
  type GooglePickerPayload,
} from "@/lib/integrations";

function connectionsUrl(origin: string, params: Record<string, string>) {
  const url = new URL("/dashboard/connections", origin);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

interface AccountSummary {
  propertySummaries?: {
    property: string; // "properties/123456789"
    displayName?: string;
    propertyType?: string;
  }[];
}

export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const code = request.nextUrl.searchParams.get("code");
  const stateParam = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");

  const fail = (reason: string) => {
    const res = NextResponse.redirect(connectionsUrl(origin, { ga_error: reason }));
    clearOAuthState(res, "google");
    return res;
  };

  if (oauthError) return fail(oauthError);
  if (!code || !stateParam) return fail("missing_params");

  const state = readOAuthState(request, "google");
  if (!state || state.state !== stateParam) return fail("invalid_state");

  const clientId = process.env.GOOGLE_CLIENT_ID!;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;
  const redirectUri = `${origin}/api/integrations/google/callback`;

  try {
    // 1) Exchange code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return fail(tokenData?.error_description ?? tokenData?.error ?? "token_exchange_failed");
    }
    const accessToken = tokenData.access_token as string;
    const refreshToken = (tokenData.refresh_token as string | undefined) ?? "";
    const expiresIn = Number(tokenData.expires_in) || 3600;
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    // 2) List GA4 properties the user can access
    const summariesRes = await fetch(
      "https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const summariesData = await summariesRes.json();
    if (!summariesRes.ok) {
      return fail(summariesData?.error?.message ?? "analytics_admin_failed");
    }

    const properties: GooglePickerPayload["properties"] = [];
    for (const account of (summariesData.accountSummaries ?? []) as AccountSummary[]) {
      for (const prop of account.propertySummaries ?? []) {
        if (!prop.property?.startsWith("properties/")) continue;
        properties.push({
          id: prop.property,
          name: prop.displayName ?? prop.property,
          timezone: undefined,
        });
      }
    }

    const payload: GooglePickerPayload = {
      accessToken,
      refreshToken,
      expiresAt,
      properties,
    };

    const pickerCode = await createPickerSession(state.agencyId, "google", payload);
    const res = NextResponse.redirect(connectionsUrl(origin, { ga_picker: pickerCode }));
    clearOAuthState(res, "google");
    return res;
  } catch (e) {
    return fail(e instanceof Error ? e.message.slice(0, 120) : "unknown_error");
  }
}
