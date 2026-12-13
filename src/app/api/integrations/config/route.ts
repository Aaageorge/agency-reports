import { NextResponse } from "next/server";

// Feature flags for the connections UI — reveals only whether env vars are
// configured, never their values.
export async function GET() {
  return NextResponse.json({
    hasMetaAppId: !!process.env.META_APP_ID,
    hasMetaAppSecret: !!process.env.META_APP_SECRET,
    hasTokenEncryptionKey: !!process.env.TOKEN_ENCRYPTION_KEY,
    hasCronSecret: !!process.env.CRON_SECRET,
    hasGoogleOAuth: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  });
}
