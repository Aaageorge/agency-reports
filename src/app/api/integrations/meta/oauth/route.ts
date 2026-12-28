import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rateLimit, authLimiter } from "@/lib/rate-limit";
import { createOAuthState, buildMetaAuthUrl, stateCookie } from "@/lib/meta-oauth";
import { getAgencyContext, canWrite } from "@/lib/team";

export const dynamic = "force-dynamic";

// GET /api/integrations/meta/oauth — start the Meta (Facebook Login) OAuth
// flow. Sets a signed state cookie for CSRF protection, then redirects to
// Meta's OAuth dialog.
export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, authLimiter);
  if (limited) return limited;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }

  if (!process.env.META_APP_ID || !process.env.META_APP_SECRET) {
    return NextResponse.json(
      { error: "Meta OAuth is not configured on the server" },
      { status: 500 }
    );
  }

  try {
    const { state, expiresAt } = createOAuthState(user.id);
    const redirectUri = `${request.nextUrl.origin}/api/integrations/meta/callback`;
    const authUrl = buildMetaAuthUrl(redirectUri, state);

    const res = NextResponse.redirect(authUrl);
    res.cookies.set(stateCookie(state, expiresAt));
    return res;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "OAuth init failed" },
      { status: 500 }
    );
  }
}
