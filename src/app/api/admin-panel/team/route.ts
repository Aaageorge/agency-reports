import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

// GET /api/admin-panel/team — all team_members rows
export async function GET() {
  try {
    await requireAdminOrThrow();
    const db = adminDb();
    const { data, error } = await db
      .from("team_members")
      .select("id, agency_id, email, role, status, created_at, joined_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ members: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ id: z.string().uuid(), action: z.literal("set_role"), role: z.enum(["admin", "viewer"]) }),
  z.object({
    id: z.string().uuid(),
    action: z.literal("set_status"),
    status: z.enum(["invited", "active", "removed"]),
  }),
  z.object({ id: z.string().uuid(), action: z.literal("delete") }),
]);

// POST /api/admin-panel/team — role / status / remove member
export async function POST(request: Request) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const body = parsed.data;
    const db = adminDb();

    if (body.action === "delete") {
      const { error } = await db.from("team_members").delete().eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      void logAudit({
        actorId: admin.id,
        actorEmail: admin.email ?? null,
        action: "team_member_removed",
        targetType: "team_member",
        targetId: body.id,
        request,
      });
      return NextResponse.json({ ok: true });
    }

    const update =
      body.action === "set_role" ? { role: body.role } : { status: body.status };
    const { error } = await db.from("team_members").update(update).eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: body.action === "set_role" ? "team_role_changed" : "team_status_changed",
      targetType: "team_member",
      targetId: body.id,
      details: update,
      request,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
