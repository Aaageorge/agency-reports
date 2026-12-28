import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { z } from "zod";

const bodySchema = z.object({
  agency_name: z.string().max(200).optional(),
  avatar_url: z.string().url().max(1000).nullable().optional(),
});

// PATCH /api/profile — update own profile row via service role.
// Exists because the profiles RLS policies had an infinite-recursion bug
// that made every client-side profiles write fail; server-side writes
// bypass RLS and are unaffected.
export async function PATCH(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { agency_name, avatar_url } = parsed.data;

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  // Empty agency_name means "unchanged" — never wipe a saved name.
  if (agency_name !== undefined && agency_name.trim()) update.agency_name = agency_name.trim();
  if (avatar_url !== undefined) update.avatar_url = avatar_url;
  if (Object.keys(update).length === 1) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const db = createServiceClient();
  const { error } = await db.from("profiles").update(update).eq("id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
