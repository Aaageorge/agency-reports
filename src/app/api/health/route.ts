import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

// GET /api/health — liveness + DB connectivity check for uptime monitors.
export async function GET() {
  const checks: Record<string, "ok" | "fail" | string> = {};

  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
  ];
  for (const key of required) {
    checks[`env:${key}`] = process.env[key] ? "ok" : "fail";
  }

  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("profiles").select("id").limit(1);
    checks.database = error ? `fail: ${error.message}` : "ok";
  } catch (e) {
    checks.database = `fail: ${e instanceof Error ? e.message : "unknown"}`;
  }

  const healthy = Object.values(checks).every((v) => v === "ok");
  return NextResponse.json(
    { status: healthy ? "ok" : "degraded", checks },
    { status: healthy ? 200 : 503 }
  );
}
