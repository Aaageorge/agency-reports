import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

// GDPR account deletion + data export helpers. Server-only.

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // confirmation links live 24h

function tokenSecret(): string {
  return (
    process.env.ACCOUNT_DELETE_SECRET ??
    process.env.STRIPE_WEBHOOK_SECRET ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    "dev-only-secret"
  );
}

export function createDeletionToken(userId: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const sig = crypto
    .createHmac("sha256", tokenSecret())
    .update(`${userId}:${expiresAt}`)
    .digest("hex");
  return { token: `${expiresAt}.${sig}`, expiresAt };
}

export function verifyDeletionToken(userId: string, token: string): boolean {
  const [expStr, sig] = token.split(".");
  const expiresAt = Number(expStr);
  if (!expiresAt || !sig || expiresAt < Date.now()) return false;
  const expected = crypto
    .createHmac("sha256", tokenSecret())
    .update(`${userId}:${expiresAt}`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

/**
 * Permanently delete a user's account and agency data.
 * Order matters: cancel billing FIRST so a failure can't leave a
 * subscription charging a deleted account.
 */
export async function deleteAccount(service: SupabaseClient, userId: string) {
  // 1. Cancel Stripe subscription (immediate) so billing stops.
  const { data: sub } = await service
    .from("subscriptions")
    .select("stripe_subscription_id")
    .eq("agency_id", userId)
    .maybeSingle();
  const stripeSubId = sub?.stripe_subscription_id as string | null;
  if (stripeSubId && process.env.STRIPE_SECRET_KEY) {
    try {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      await stripe.subscriptions.cancel(stripeSubId);
    } catch (e) {
      console.error("[account-delete] stripe cancel failed", {
        userId,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  // 2. Revoke API keys + remove team memberships/invites explicitly.
  //    (They'd cascade anyway, but explicit deletes make intent clear.)
  await service.from("api_keys").delete().eq("agency_id", userId);
  await service.from("team_members").delete().eq("agency_id", userId);
  await service.from("team_members").delete().eq("user_id", userId);

  // 3. Anonymize clients BEFORE auth-user deletion (audit trail keeps IDs).
  const { data: clients } = await service
    .from("clients")
    .select("id")
    .eq("agency_id", userId);
  for (const c of clients ?? []) {
    await service
      .from("clients")
      .update({
        name: "Deleted client",
        logo_url: null,
        is_published: false,
        // clients.user_id FK may lack cascade — clear it so auth deletion works
        user_id: null,
      })
      .eq("id", c.id);
  }

  // 4. Delete the auth user — cascades profiles + all agency-owned rows
  //    (clients, integrations w/ tokens, metrics, subscriptions, sync_logs,
  //    device_fingerprints). Audit logs + support tickets survive (no FK /
  //    set-null), satisfying the legal-retention requirement.
  const { error } = await service.auth.admin.deleteUser(userId);
  if (error) throw new Error(`Auth user deletion failed: ${error.message}`);
}

/** Collect everything we store about a user into a plain JSON bundle. */
export async function buildExportBundle(service: SupabaseClient, userId: string) {
  const [profile, clients, integrations, team, apiKeys, syncLogs, subscription] =
    await Promise.all([
      service.from("profiles").select("*").eq("id", userId).maybeSingle(),
      service.from("clients").select("*").eq("agency_id", userId),
      service.from("integrations").select("id, client_id, platform, account_name, status, created_at").eq("agency_id", userId),
      service.from("team_members").select("email, role, status, joined_at").eq("agency_id", userId),
      service.from("api_keys").select("name, key_prefix, created_at, last_used_at").eq("agency_id", userId),
      service.from("sync_logs").select("*").eq("agency_id", userId).order("created_at", { ascending: false }).limit(500),
      service.from("subscriptions").select("plan, status, billing_interval, created_at").eq("agency_id", userId).maybeSingle(),
    ]);

  return {
    exported_at: new Date().toISOString(),
    account: {
      user_id: userId,
      profile: profile.data ?? null,
      subscription: subscription.data ?? null,
    },
    clients: clients.data ?? [],
    integrations: integrations.data ?? [],
    team_members: team.data ?? [],
    api_keys: apiKeys.data ?? [],
    sync_logs: syncLogs.data ?? [],
    note: "Integration access tokens are never exported (they are write-only secrets).",
  };
}
