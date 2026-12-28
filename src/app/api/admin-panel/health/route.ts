import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { getAuditCount24h } from "@/lib/admin-queries";

// GET /api/admin-panel/health — DB connectivity, env flags, sync health
export async function GET() {
  try {
    await requireAdminOrThrow();
    const db = adminDb();
    const since24 = new Date(Date.now() - 86400_000).toISOString();

    const [ping, syncRes, auditCount] = await Promise.all([
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("sync_runs").select("status").gte("started_at", since24),
      getAuditCount24h(),
    ]);

    const runs = syncRes.data ?? [];
    const ok = runs.filter((r) => r.status === "success").length;

    return NextResponse.json({
      database: ping.error ? { ok: false, error: ping.error.message } : { ok: true },
      env: {
        SENTRY_DSN: !!process.env.SENTRY_DSN,
        RESEND_API_KEY: !!process.env.RESEND_API_KEY,
        EMAIL_FROM: !!process.env.EMAIL_FROM,
        UPSTASH_REDIS: !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
        STRIPE_SECRET_KEY: !!process.env.STRIPE_SECRET_KEY,
        STRIPE_WEBHOOK_SECRET: !!process.env.STRIPE_WEBHOOK_SECRET,
        GROQ_API_KEY: !!process.env.GROQ_API_KEY,
        META_APP: !!(process.env.META_APP_ID && process.env.META_APP_SECRET),
        ADMIN_ALLOWED_EMAILS: !!process.env.ADMIN_ALLOWED_EMAILS,
      },
      sync24h: {
        total: runs.length,
        success: ok,
        rate: runs.length ? Math.round((ok / runs.length) * 1000) / 10 : null,
      },
      auditEvents24h: auditCount,
      checkedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
