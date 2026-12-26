import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const bodySchema = z.object({
  fingerprint_hash: z.string().regex(/^[a-f0-9]{64}$/),
  device_info: z.record(z.unknown()).optional(),
});

function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null
  );
}

// POST /api/auth/fingerprint — called after login/signup.
// Records the device, detects shared devices across accounts, and flags
// suspicious profiles. Never blocks auth — returns { suspicious } so the
// client can warn.
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid fingerprint" }, { status: 400 });
  }
  const { fingerprint_hash, device_info } = parsed.data;
  const ip = clientIp(request);

  const db = createServiceClient();

  // Other accounts already seen on this device?
  const { data: others } = await db
    .from("device_fingerprints")
    .select("user_id")
    .eq("fingerprint_hash", fingerprint_hash)
    .neq("user_id", user.id)
    .limit(5);
  const sharedWith = Array.from(
    new Set((others ?? []).map((r) => r.user_id as string))
  );

  // Has this user logged in from a different device before? (checked before
  // the upsert, so an existing row for this hash doesn't count as "other").
  const { data: ownRow } = await db
    .from("device_fingerprints")
    .select("id")
    .eq("user_id", user.id)
    .eq("fingerprint_hash", fingerprint_hash)
    .maybeSingle();
  const { data: ownDevices } = await db
    .from("device_fingerprints")
    .select("fingerprint_hash")
    .eq("user_id", user.id)
    .neq("fingerprint_hash", fingerprint_hash)
    .limit(1);
  const isNewDeviceForUser = !ownRow && (ownDevices ?? []).length > 0;

  const now = new Date().toISOString();
  const { error: upsertError } = await db.from("device_fingerprints").upsert(
    {
      user_id: user.id,
      fingerprint_hash,
      device_info: device_info ?? {},
      ip_address: ip,
      last_seen: now,
    },
    { onConflict: "fingerprint_hash,user_id" }
  );
  if (upsertError) {
    console.error("[fingerprint] upsert failed:", upsertError.message);
  }

  let suspicious = false;
  let reason: string | null = null;
  let blocked = false;

  if (sharedWith.length > 0) {
    suspicious = true;
    // 2+ OTHER accounts on this device = 3rd+ account → hard block.
    // 1 other account = flag for review only.
    blocked = sharedWith.length >= 2;
    reason = blocked
      ? `Device shared with ${sharedWith.length + 1} accounts — free-tier abuse suspected`
      : `Device shared with ${sharedWith.length} other account(s)`;
    await db
      .from("profiles")
      .update({
        is_suspicious: true,
        suspicious_reason: reason,
        ...(blocked ? { abuse_blocked: true } : {}),
      })
      .eq("id", user.id);
    void logAudit({
      actorId: user.id,
      actorEmail: user.email ?? null,
      action: "suspicious_device",
      targetType: "profile",
      targetId: user.id,
      details: { fingerprint_hash, shared_user_ids: sharedWith, ip },
      request,
    });
  } else if (isNewDeviceForUser) {
    // Known user on a new device — flag for review, don't mark suspicious
    // unless it also shares with other accounts.
    void logAudit({
      actorId: user.id,
      actorEmail: user.email ?? null,
      action: "new_device_login",
      targetType: "profile",
      targetId: user.id,
      details: { fingerprint_hash, ip },
      request,
    });
  }

  return NextResponse.json({ ok: true, suspicious, blocked, reason });
}
