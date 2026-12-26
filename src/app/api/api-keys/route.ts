import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateApiKey } from "@/lib/api-key-auth";
import { effectivePlanId } from "@/lib/plan-access";
import { getAgencyContext } from "@/lib/team";
import { rateLimit, apiLimiter } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";
import { z } from "zod";

const createBody = z.object({ name: z.string().min(1).max(80) });

export async function GET(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  const { data: keys, error } = await supabase
    .from("api_keys")
    .select("id, name, key_prefix, last_used_at, request_count, created_at")
    .eq("agency_id", ctx.agencyId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ keys: keys ?? [] });
}

export async function POST(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  if (ctx.role === "viewer") {
    return NextResponse.json({ error: "Viewers cannot manage API keys" }, { status: 403 });
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan, status")
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();
  const plan = effectivePlanId(sub);
  if (plan === "free") {
    return NextResponse.json({ error: "API access requires a Pro or Agency plan" }, { status: 403 });
  }

  const parsed = await parseBody(request, createBody);
  if (!parsed.ok) return parsed.response;

  const { raw, prefix, hash } = generateApiKey();
  const { data: key, error } = await supabase
    .from("api_keys")
    .insert({
      agency_id: ctx.agencyId,
      name: parsed.data.name,
      key_hash: hash,
      key_prefix: prefix,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Raw key is returned exactly once — it is never stored.
  return NextResponse.json({ id: key.id, key: raw, prefix });
}

export async function DELETE(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  if (ctx.role === "viewer") {
    return NextResponse.json({ error: "Viewers cannot manage API keys" }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const { error } = await supabase
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("agency_id", ctx.agencyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
