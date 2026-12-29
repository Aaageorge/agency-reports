import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { getAdminUsers } from "@/lib/admin-queries";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

// GET /api/admin-panel/users?q= — all users with profile/subscription/client summary
export async function GET(request: Request) {
  try {
    await requireAdminOrThrow();
    const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";
    let users = await getAdminUsers();
    if (q) {
      users = users.filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          u.agencyName.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
      );
    }
    return NextResponse.json({ users });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ id: z.string().uuid(), action: z.literal("set_role"), role: z.enum(["user", "admin"]) }),
  z.object({ id: z.string().uuid(), action: z.literal("set_blocked"), blocked: z.boolean() }),
  z.object({
    id: z.string().uuid(),
    action: z.literal("set_suspicious"),
    suspicious: z.boolean(),
    reason: z.string().max(500).optional(),
  }),
  z.object({ id: z.string().uuid(), action: z.literal("delete"), confirm: z.literal("DELETE") }),
]);

// POST /api/admin-panel/users — role / abuse flags / delete
export async function POST(request: Request) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const body = parsed.data;
    const db = adminDb();

    if (body.id === admin.id && body.action === "delete") {
      return NextResponse.json({ error: "You cannot delete your own admin account" }, { status: 400 });
    }
    if (body.id === admin.id && body.action === "set_role" && body.role !== "admin") {
      return NextResponse.json({ error: "You cannot demote yourself" }, { status: 400 });
    }

    if (body.action === "delete") {
      // clients.user_id FK may lack ON DELETE CASCADE — clear it first so
      // auth-user deletion doesn't fail on the constraint.
      await db.from("clients").update({ user_id: null }).eq("user_id", body.id);
      const { error } = await db.auth.admin.deleteUser(body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      void logAudit({
        actorId: admin.id,
        actorEmail: admin.email ?? null,
        action: "user_deleted",
        targetType: "user",
        targetId: body.id,
        request,
      });
      return NextResponse.json({ ok: true });
    }

    let update: Record<string, unknown>;
    let auditAction: string;
    if (body.action === "set_role") {
      update = { role: body.role };
      auditAction = body.role === "admin" ? "role_promoted" : "role_demoted";
    } else if (body.action === "set_blocked") {
      update = { abuse_blocked: body.blocked };
      auditAction = body.blocked ? "user_blocked" : "user_unblocked";
    } else {
      update = {
        is_suspicious: body.suspicious,
        suspicious_reason: body.suspicious ? (body.reason ?? null) : null,
      };
      auditAction = body.suspicious ? "user_flagged_suspicious" : "user_unflagged";
    }

    const { error } = await db.from("profiles").update(update).eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: auditAction,
      targetType: "profile",
      targetId: body.id,
      details: update,
      request,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
