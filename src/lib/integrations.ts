import type { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { encryptSecret, decryptSecret, seal, unseal } from "@/lib/token-crypto";

// ---------- Types ----------

export const INTEGRATION_PLATFORMS = ["meta_ads", "facebook_page", "instagram", "ga4"] as const;
export type IntegrationPlatform = (typeof INTEGRATION_PLATFORMS)[number];

export interface IntegrationRow {
  id: string;
  agency_id: string;
  client_id: string | null;
  platform: IntegrationPlatform;
  external_id: string;
  account_name: string | null;
  status: "active" | "expired" | "error";
  metadata: Record<string, unknown>;
  token_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Shape safe to send to the browser — never includes token columns. */
export function publicIntegration(row: Record<string, unknown>) {
  const { access_token, refresh_token, agency_id, ...rest } = row;
  void access_token;
  void refresh_token;
  void agency_id;
  return rest;
}

// ---------- Auth helper for API routes ----------

export async function requireUserId(): Promise<string | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// ---------- OAuth state cookie ----------

interface OAuthState {
  state: string;
  agencyId: string;
  exp: number;
}

function stateCookieName(provider: "meta" | "google") {
  return oauthStateCookieName(provider);
}

export function oauthStateCookieName(provider: "meta" | "google") {
  return `oauth_state_${provider}`;
}

export function createOAuthState(
  provider: "meta" | "google",
  agencyId: string
): { state: string; cookieValue: string } {
  const state = crypto.randomUUID();
  const cookieValue = seal<OAuthState>({
    state,
    agencyId,
    exp: Date.now() + 10 * 60 * 1000,
  });
  return { state, cookieValue };
}

export function oauthStateCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };
}

export function readOAuthState(
  request: NextRequest,
  provider: "meta" | "google"
): OAuthState | null {
  const raw = request.cookies.get(stateCookieName(provider))?.value;
  if (!raw) return null;
  const data = unseal<OAuthState>(raw);
  if (!data || data.exp < Date.now()) return null;
  return data;
}

export function clearOAuthState(res: NextResponse, provider: "meta" | "google") {
  res.cookies.set(stateCookieName(provider), "", { path: "/", maxAge: 0 });
}

// ---------- Picker sessions (encrypted payload stored server-side) ----------

export interface MetaPickerPayload {
  userToken: string;
  userTokenExpiresAt: string; // ISO
  adAccounts: { id: string; name: string; currency?: string; timezone_name?: string }[];
  pages: {
    id: string;
    name: string;
    accessToken: string;
    instagram?: { id: string; username?: string };
  }[];
}

export interface GooglePickerPayload {
  accessToken: string;
  refreshToken: string;
  expiresAt: string; // ISO
  properties: { id: string; name: string; timezone?: string }[];
}

const PICKER_TTL_MS = 10 * 60 * 1000;

export async function createPickerSession(
  agencyId: string,
  provider: "meta" | "google",
  payload: MetaPickerPayload | GooglePickerPayload
): Promise<string> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("integration_picker_sessions")
    .insert({
      agency_id: agencyId,
      provider,
      payload: encryptSecret(JSON.stringify(payload)),
      expires_at: new Date(Date.now() + PICKER_TTL_MS).toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`Failed to store picker session: ${error?.message}`);
  return data.id as string;
}

export async function loadPickerSession<T>(
  code: string,
  agencyId: string,
  provider: "meta" | "google"
): Promise<T | null> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("integration_picker_sessions")
    .select("payload, expires_at")
    .eq("id", code)
    .eq("agency_id", agencyId)
    .eq("provider", provider)
    .maybeSingle();
  if (!data) return null;
  if (new Date(data.expires_at).getTime() < Date.now()) return null;
  try {
    return JSON.parse(decryptSecret(data.payload as string)) as T;
  } catch {
    return null;
  }
}

export async function consumePickerSession(code: string, agencyId: string) {
  const supabase = createServiceClient();
  await supabase
    .from("integration_picker_sessions")
    .delete()
    .eq("id", code)
    .eq("agency_id", agencyId);
}

/** Token-free view of a picker payload for rendering the selection UI. */
export function pickerDisplayItems(
  provider: "meta" | "google",
  payload: MetaPickerPayload | GooglePickerPayload
) {
  if (provider === "google") {
    const p = payload as GooglePickerPayload;
    return p.properties.map((prop) => ({
      key: prop.id,
      type: "ga4" as const,
      id: prop.id,
      name: prop.name,
      detail: prop.timezone ?? "GA4 property",
    }));
  }
  const p = payload as MetaPickerPayload;
  const items: {
    key: string;
    type: "meta_ads" | "facebook_page" | "instagram";
    id: string;
    name: string;
    detail?: string;
  }[] = [];
  for (const a of p.adAccounts) {
    items.push({
      key: `meta_ads:${a.id}`,
      type: "meta_ads",
      id: a.id,
      name: a.name,
      detail: [a.currency, a.timezone_name].filter(Boolean).join(" · ") || "Ad account",
    });
  }
  for (const page of p.pages) {
    items.push({
      key: `facebook_page:${page.id}`,
      type: "facebook_page",
      id: page.id,
      name: page.name,
      detail: "Facebook Page",
    });
    if (page.instagram) {
      items.push({
        key: `instagram:${page.instagram.id}`,
        type: "instagram",
        id: page.instagram.id,
        name: page.instagram.username ? `@${page.instagram.username}` : "Instagram",
        detail: `Instagram · ${page.name}`,
      });
    }
  }
  return items;
}
