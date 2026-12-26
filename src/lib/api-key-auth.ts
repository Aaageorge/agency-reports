import { createHash, randomBytes } from "crypto";
import { effectivePlanId } from "@/lib/plan-access";

export function hashApiKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export interface ApiKeyAuth {
  agencyId: string;
  keyId: string;
  plan: string;
}

/**
 * Authenticate a public API request via `Authorization: Bearer ar_...`
 * or `x-api-key`. Returns null when invalid/revoked.
 */
export async function authenticateApiKey(request: Request): Promise<ApiKeyAuth | null> {
  const header =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    request.headers.get("x-api-key") ??
    "";
  if (!header || !header.startsWith("ar_")) return null;

  const { createServiceClient } = await import("@/lib/supabase/service");
  const service = createServiceClient();
  const { data: key } = await service
    .from("api_keys")
    .select("id, agency_id")
    .eq("key_hash", hashApiKey(header))
    .is("revoked_at", null)
    .maybeSingle();

  if (!key) return null;

  const { data: sub } = await service
    .from("subscriptions")
    .select("plan, status")
    .eq("agency_id", key.agency_id)
    .maybeSingle();

  // Fire-and-forget usage stats.
  void service
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", key.id);

  return {
    agencyId: key.agency_id as string,
    keyId: key.id as string,
    plan: effectivePlanId(sub) as string,
  };
}

/** Generate a new raw API key. Store only hashApiKey(raw) in the DB. */
export function generateApiKey(): { raw: string; prefix: string; hash: string } {
  const raw = `ar_${randomBytes(24).toString("hex")}`;
  return { raw, prefix: raw.slice(0, 11), hash: hashApiKey(raw) };
}
