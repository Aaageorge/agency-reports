import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export type TeamRole = "owner" | "admin" | "viewer";

export interface AgencyContext {
  /** The agency owner's profile id — the value stored in *.agency_id columns. */
  agencyId: string;
  /** Caller's role within that agency. */
  role: TeamRole;
  /** True when the caller IS the owner (not an invited member). */
  isOwner: boolean;
}

/**
 * Resolve which agency a user acts for. Owners map to themselves; invited
 * members map to the owning agency. Returns null context agencyId=user.id
 * when the user belongs to no team (the common case).
 */
export async function getAgencyContext(userId: string): Promise<AgencyContext> {
  const supabase = createClient();
  const { data: member } = await supabase
    .from("team_members")
    .select("agency_id, role")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (member?.agency_id) {
    return {
      agencyId: member.agency_id as string,
      role: (member.role as TeamRole) ?? "viewer",
      isOwner: false,
    };
  }
  return { agencyId: userId, role: "owner", isOwner: true };
}

/** Viewer role is read-only — writes must be rejected server-side. */
export function canWrite(ctx: AgencyContext): boolean {
  return ctx.role !== "viewer";
}

/** Accept pending team invites matching the user's email. Idempotent. */
export async function acceptPendingInvites(userId: string, email: string | null) {
  if (!email) return;
  const service = createServiceClient();
  await service
    .from("team_members")
    .update({
      user_id: userId,
      status: "active",
      joined_at: new Date().toISOString(),
    })
    .eq("email", email.toLowerCase())
    .eq("status", "invited")
    .is("user_id", null);
}
