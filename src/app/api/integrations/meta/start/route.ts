import { NextRequest, NextResponse } from "next/server";
import {
  requireUserId,
  createOAuthState,
  oauthStateCookieName,
  oauthStateCookieOptions,
} from "@/lib/integrations";

const SCOPES = [
  "ads_read",
  "read_insights",
  "pages_show_list",
  "pages_read_engagement",
  "instagram_basic",
  "instagram_manage_insights",
  "business_management",
].join(",");

export async function GET(request: NextRequest) {
  const agencyId = await requireUserId();
  if (!agencyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // META_APP_SECRET is only needed at callback time (code exchange).
  // Manual token mode works without it.
  if (!process.env.META_APP_ID) {
    return NextResponse.json({ error: "Meta app is not configured" }, { status: 500 });
  }

  const { state, cookieValue } = createOAuthState("meta", agencyId);
  const origin = new URL(request.url).origin;
  const redirectUri = `${origin}/api/integrations/meta/callback`;

  const url = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  url.searchParams.set("client_id", process.env.META_APP_ID);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);
  url.searchParams.set("response_type", "code");

  const res = NextResponse.redirect(url.toString());
  res.cookies.set(oauthStateCookieName("meta"), cookieValue, oauthStateCookieOptions());
  return res;
}
