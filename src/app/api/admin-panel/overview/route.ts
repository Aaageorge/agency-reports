import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { getAdminOverview, getAdminUsers } from "@/lib/admin-queries";

// GET /api/admin-panel/overview — dashboard KPIs + recent signups
export async function GET() {
  try {
    await requireAdminOrThrow();
    const db = adminDb();

    const [overview, users, { count: agencyCount }] = await Promise.all([
      getAdminOverview(),
      getAdminUsers(),
      db.from("profiles").select("id", { count: "exact", head: true }),
    ]);

    const weekAgo = Date.now() - 7 * 86400_000;
    const recentSignups = users
      .filter((u) => new Date(u.createdAt).getTime() >= weekAgo)
      .slice(0, 20)
      .map((u) => ({
        id: u.id,
        email: u.email,
        agencyName: u.agencyName,
        plan: u.plan,
        createdAt: u.createdAt,
      }));

    return NextResponse.json({
      ...overview,
      totalUsers: users.length,
      totalAgencies: agencyCount ?? users.length,
      recentSignups,
    });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
