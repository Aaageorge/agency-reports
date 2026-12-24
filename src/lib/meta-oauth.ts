import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

// Server-only helpers for the Meta OAuth (Facebook Login) flow.
// State is an HMAC-signed "nonce.userId" token stored in a short-lived
// httpOnly cookie — no server-side state table needed for CSRF protection.

const STATE_COOKIE = "meta_oauth_state";
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const META_SCOPES = "ads_read,ads_management,business_management";
const GRAPH = "https://graph.facebook.com/v21.0";
const DIALOG = "https://www.facebook.com/v21.0/dialog/oauth";

function stateSecret(): string {
  const secret = process.env.META_APP_SECRET ?? process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret) throw new Error("META_APP_SECRET (or TOKEN_ENCRYPTION_KEY) is not configured");
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", stateSecret()).update(payload).digest("base64url");
}

export function createOAuthState(userId: string): { state: string; expiresAt: number } {
  const nonce = randomBytes(16).toString("base64url");
  const expiresAt = Date.now() + STATE_TTL_MS;
  const payload = `${nonce}.${userId}.${expiresAt}`;
  return { state: `${payload}.${sign(payload)}`, expiresAt };
}

export function verifyOAuthState(
  state: string | null,
  cookieValue: string | null
): { userId: string } | null {
  if (!state || !cookieValue || state !== cookieValue) return null;
  const parts = state.split(".");
  if (parts.length !== 4) return null;
  const [nonce, userId, expiresAtStr, sig] = parts;
  const payload = `${nonce}.${userId}.${expiresAtStr}`;
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
  return { userId };
}

export function stateCookie(state: string, expiresAt: number) {
  return {
    name: STATE_COOKIE,
    value: state,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)),
  };
}

export function buildMetaAuthUrl(redirectUri: string, state: string): string {
  const appId = process.env.META_APP_ID;
  if (!appId) throw new Error("META_APP_ID is not configured");
  const url = new URL(DIALOG);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", META_SCOPES);
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeCodeForToken(
  code: string,
  redirectUri: string
): Promise<{ accessToken: string; expiresIn?: number }> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID / META_APP_SECRET are not configured");
  }
  const url = new URL(`${GRAPH}/oauth/access_token`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("code", code);
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15_000) });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };
  if (!res.ok || !data.access_token) {
    throw new Error(`Meta token exchange failed: ${data.error?.message ?? res.status}`);
  }
  return { accessToken: data.access_token, expiresIn: data.expires_in };
}

export function clearStateCookie(res: NextResponse) {
  res.cookies.set({ ...stateCookie("", Date.now()), maxAge: 0 });
}
