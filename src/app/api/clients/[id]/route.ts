import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_FIELDS = [
  "name",
  "logo_url",
  "primary_color",
  "secondary_color",
  "ga4_property_id",
  "ga4_service_account",
  "meta_ad_account_id",
  "meta_access_token",
  "is_published",
  "template_sections",
] as const;

interface AppliedTemplate {
  template_id: string;
  template_sections: unknown[];
  created_at?: string;
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  // Append an additional template report — only when the client already
  // has a primary template; otherwise fall through and set it as primary
  if (body?.append_template) {
    const { data: existing } = await supabase
      .from("clients")
      .select("templates_applied, template_sections, template_id")
      .eq("id", params.id)
      .eq("agency_id", user.id)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
    const hasPrimary =
      !!existing.template_id ||
      (Array.isArray(existing.template_sections) &&
        existing.template_sections.length > 0);

    if (hasPrimary) {
      const current = (existing.templates_applied ?? []) as AppliedTemplate[];
      const entry: AppliedTemplate = {
        template_id: body.append_template.template_id,
        template_sections: body.append_template.template_sections ?? [],
        created_at: new Date().toISOString(),
      };
      const { data: client, error } = await supabase
        .from("clients")
        .update({
          templates_applied: [...current, entry],
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.id)
        .eq("agency_id", user.id)
        .select()
        .maybeSingle();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ client });
    }
    // No primary yet — fall through to set template_id/template_sections
  }

  // Update sections of an appended template report (1-based index)
  if (
    typeof body?.template_index === "number" &&
    body.template_index > 0 &&
    "template_sections" in body
  ) {
    const { data: existing } = await supabase
      .from("clients")
      .select("templates_applied")
      .eq("id", params.id)
      .eq("agency_id", user.id)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
    const current = (existing.templates_applied ?? []) as AppliedTemplate[];
    const idx = body.template_index - 1;
    if (idx < 0 || idx >= current.length) {
      return NextResponse.json({ error: "Template report not found" }, { status: 404 });
    }
    const nextApplied = current.map((entry, i) =>
      i === idx ? { ...entry, template_sections: body.template_sections } : entry
    );
    const { data: client, error } = await supabase
      .from("clients")
      .update({
        templates_applied: nextApplied,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id)
      .eq("agency_id", user.id)
      .select()
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ client });
  }

  const updates: Record<string, unknown> = {};
  for (const field of ALLOWED_FIELDS) {
    if (field in body) updates[field] = body[field];
  }
  updates.updated_at = new Date().toISOString();

  const { data: client, error } = await supabase
    .from("clients")
    .update(updates)
    .eq("id", params.id)
    .eq("agency_id", user.id)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  return NextResponse.json({ client });
}
