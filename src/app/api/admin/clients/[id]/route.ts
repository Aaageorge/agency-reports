import { NextResponse } from "next/server";
import { requireAdminOrThrow } from "@/lib/admin";
import { getAdminClientDetail } from "@/lib/admin-queries";

// GET /api/admin/clients/[id] — detail drawer data
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireAdminOrThrow();
    const detail = await getAdminClientDetail(params.id);
    if (!detail.client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
