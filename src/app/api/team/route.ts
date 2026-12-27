import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getAgencyContext, acceptPendingInvites } from "@/lib/team";
import { parseBody } from "@/lib/validation";
import { rateLimit, apiLimiter } from "@/lib/rate-limit";
import { sendEmail, emailEnabled } from "@/lib/email";

const inviteBody = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "viewer"]).default("viewer"),
});

const patchBody = z.object({
  id: z.string().uuid(),
  action: z.enum(["set_role", "remove", "resend"]),
  role: z.enum(["admin", "viewer"]).optional(),
});

async function requireUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function GET(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  // Accept any pending invites for this email on first load.
  await acceptPendingInvites(user.id, user.email ?? null);

  const supabase = createClient();
  const { data: members, error } = await supabase
    .from("team_members")
    .select("id, email, role, status, created_at, joined_at")
    .eq("agency_id", ctx.agencyId)
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // For members, RLS only exposes their own row — surface their context too.
  return NextResponse.json({ members: members ?? [], context: ctx });
}

export async function POST(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  if (!ctx.isOwner) {
    return NextResponse.json({ error: "Only the account owner can invite members" }, { status: 403 });
  }

  const parsed = await parseBody(request, inviteBody);
  if (!parsed.ok) return parsed.response;
  const { email, role } = parsed.data;
  const normalized = email.toLowerCase();

  if (normalized === (user.email ?? "").toLowerCase()) {
    return NextResponse.json({ error: "You can't invite yourself" }, { status: 400 });
  }

  const service = createServiceClient();

  // Upsert invite row first so accept works even if the auth invite email
  // is delayed or the user already has an account.
  const { data: member, error } = await service
    .from("team_members")
    .upsert(
      {
        agency_id: ctx.agencyId,
        email: normalized,
        role,
        status: "invited",
        invited_by: user.id,
        user_id: null,
        joined_at: null,
      },
      { onConflict: "agency_id,email" }
    )
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  if (emailEnabled()) {
    // Resend path: invite email links to sign-in; the invite auto-accepts
    // on first login via acceptPendingInvites.
    const roleLabel = role === "admin" ? "an admin" : "a viewer";
    const mail = await sendEmail({
      to: normalized,
      subject: "You've been invited to an Agency Reports workspace",
      html: `<p>Hi,</p><p>You've been invited to join an Agency Reports workspace as <b>${roleLabel}</b>.</p><p><a href="${appUrl}/login">Sign in or create your account</a> with this email address — your invitation is applied automatically.</p><p>— Agency Reports</p>`,
      text: `You've been invited to an Agency Reports workspace as ${roleLabel}. Sign in at ${appUrl}/login with this email — the invite applies automatically.`,
    });
    if (mail.ok) {
      return NextResponse.json({ ok: true, id: member.id });
    }
    // Resend can fail for deliverability reasons (unverified domain,
    // onboarding@resend.dev only delivers to the Resend account owner).
    // The invite row is already saved — fall back to Supabase's mailer
    // instead of failing the whole invite.
    console.warn("[team] Resend invite failed, trying Supabase mailer", {
      email: normalized,
      error: mail.error,
    });
  }

  // Fallback: Supabase's built-in invite mailer (also used when Resend is
  // not configured or fails).
  try {
    const { error: inviteError } = await createServiceClient().auth.admin.inviteUserByEmail(normalized, {
      data: { invited_to_agency: ctx.agencyId },
      redirectTo: `${appUrl}/auth/callback`,
    });
    // inviteUserByEmail errors when the user already exists — that's fine,
    // they can still accept via /api/team/accept on next login.
    if (inviteError && !/already|exists|registered/i.test(inviteError.message)) {
      return NextResponse.json({ error: inviteError.message }, { status: 502 });
    }
  } catch (e) {
    // Invite row is already saved — a mailer failure shouldn't fail the invite.
    console.error("[team] inviteUserByEmail threw", {
      email: normalized,
      error: e instanceof Error ? e.message : String(e),
    });
  }

  return NextResponse.json({ ok: true, id: member.id });
}

export async function PATCH(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  if (!ctx.isOwner) {
    return NextResponse.json({ error: "Only the account owner can manage the team" }, { status: 403 });
  }

  const parsed = await parseBody(request, patchBody);
  if (!parsed.ok) return parsed.response;
  const { id, action, role } = parsed.data;

  const supabase = createClient();
  if (action === "set_role") {
    if (!role) return NextResponse.json({ error: "role required" }, { status: 400 });
    const { error } = await supabase
      .from("team_members")
      .update({ role })
      .eq("id", id)
      .eq("agency_id", ctx.agencyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "remove") {
    const { error } = await supabase
      .from("team_members")
      .update({ status: "removed", user_id: null })
      .eq("id", id)
      .eq("agency_id", ctx.agencyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // resend — re-send the Supabase invite email
  const { data: member } = await supabase
    .from("team_members")
    .select("email")
    .eq("id", id)
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();
  if (!member?.email) return NextResponse.json({ error: "Member not found" }, { status: 404 });
  const service = createServiceClient();
  try {
    const { error: inviteError } = await service.auth.admin.inviteUserByEmail(member.email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/auth/callback`,
    });
    if (inviteError && !/already|exists|registered/i.test(inviteError.message)) {
      return NextResponse.json({ error: inviteError.message }, { status: 502 });
    }
  } catch (e) {
    console.error("[team] resend inviteUserByEmail threw", {
      error: e instanceof Error ? e.message : String(e),
    });
  }
  return NextResponse.json({ ok: true });
}
