import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { parseBody, integrationPatchBody } from "@/lib/validation";
import { getAgencyContext, canWrite } from "@/lib/team";

// PATCH /api/integrations/[id] — reassign client (or clear it).
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }
  const agencyId = teamCtx.agencyId;

  const parsed = await parseBody(request, integrationPatchBody);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!("client_id" in body)) {
    return NextResponse.json({ error: "client_id is required" }, { status: 400 });
  }

  if (body.client_id) {
    const { data: client } = await supabase
      .from("clients")
      .select("id")
      .eq("id", body.client_id)
      .eq("agency_id", agencyId)
      .maybeSingle();
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
  }

  const service = createServiceClient();
  const { data, error } = await service
    .from("integrations")
    .update({ client_id: body.client_id, updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .eq("agency_id", agencyId)
    .select("id, client_id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Integration not found" }, { status: 404 });

  return NextResponse.json({ ok: true });
}

// DELETE /api/integrations/[id] — disconnect (metrics cascade).
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }

  const service = createServiceClient();
  const { error } = await service
    .from("integrations")
    .delete()
    .eq("id", params.id)
    .eq("agency_id", teamCtx.agencyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
