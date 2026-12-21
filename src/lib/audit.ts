import { createServiceClient } from "@/lib/supabase/service";

export type AuditAction =
  | "login_failed"
  | "admin_access"
  | "admin_access_denied"
  | "role_change"
  | "subscription_change"
  | "checkout_initiated"
  | "client_created"
  | "client_deleted"
  | "integration_connected"
  | "integration_disconnected"
  | "report_published"
  | (string & {});

export interface AuditEntry {
  actorId?: string | null;
  actorEmail?: string | null;
  action: AuditAction;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  request?: Request;
}

function clientMeta(request?: Request) {
  if (!request) return {};
  return {
    ip_address:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null,
    user_agent: request.headers.get("user-agent"),
  };
}

/**
 * Writes an audit_log row via the service-role client (bypasses RLS —
 * the table has no write policies for anon/authenticated).
 * Never throws: audit failures must not break the request.
 */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    const db = createServiceClient();
    const { error } = await db.from("audit_log").insert({
      actor_id: entry.actorId ?? null,
      actor_email: entry.actorEmail ?? null,
      action: entry.action,
      target_type: entry.targetType ?? null,
      target_id: entry.targetId ?? null,
      details: entry.details ?? null,
      ...clientMeta(entry.request),
    });
    if (error) console.error("[audit] insert failed:", error.message);
  } catch (e) {
    console.error("[audit] insert failed:", e);
  }
}
