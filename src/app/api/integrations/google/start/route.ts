import { NextRequest, NextResponse } from "next/server";
import {
  requireUserId,
  createOAuthState,
  oauthStateCookieName,
  oauthStateCookieOptions,
} from "@/lib/integrations";

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";

export async function GET(request: NextRequest) {
  const agencyId = await requireUserId();
  if (!agencyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.json({ error: "Google OAuth is not configured" }, { status: 500 });
  }

  const { state, cookieValue } = createOAuthState("google", agencyId);
  const origin = new URL(request.url).origin;
  const redirectUri = `${origin}/api/integrations/google/callback`;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("scope", SCOPE);
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url.toString());
  res.cookies.set(oauthStateCookieName("google"), cookieValue, oauthStateCookieOptions());
  return res;
}
