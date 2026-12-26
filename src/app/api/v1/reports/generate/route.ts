import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { authenticateApiKey } from "@/lib/api-key-auth";
import { rateLimit, hourlyApiLimiter } from "@/lib/rate-limit";
import { POST as generateReport } from "@/app/api/clients/[id]/generate-report/route";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// POST /api/v1/reports/generate
// Body: { client_id, all?, t? (template index), format? }
// Generates (or fills empty sections of) the report, then returns the
// public report URL. `format` is advisory — PDF/DOCX/PPTX export happens
// client-side on the report page.
export async function POST(request: Request) {
  const auth = await authenticateApiKey(request);
  if (!auth) {
    return NextResponse.json(
      { error: "Invalid or missing API key" },
      { status: 401 }
    );
  }
  const limited = await rateLimit(
    request,
    hourlyApiLimiter(auth.plan === "agency" ? 1000 : 100),
    `key:${auth.keyId}`
  );
  if (limited) return limited;

  let body: { client_id?: string; all?: boolean; t?: number | string; format?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body.client_id) {
    return NextResponse.json({ error: "client_id is required" }, { status: 400 });
  }

  // Verify the client belongs to this agency before generating.
  const supabase = createServiceClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, slug")
    .eq("id", body.client_id)
    .eq("agency_id", auth.agencyId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  // Delegate to the existing generation pipeline (it re-authenticates the
  // same API key and enforces ownership + rate limits again).
  const inner = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: JSON.stringify({ all: body.all === true, t: body.t ?? 0 }),
  });
  const res = await generateReport(inner, { params: { id: client.id } });
  const data = await res.json().catch(() => ({}));

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return NextResponse.json(
    {
      ...data,
      report_url: client.slug ? `${appUrl}/client/${client.slug}` : null,
      format: body.format ?? "pdf",
      note: "PDF/DOCX/PPTX files are generated client-side from report_url.",
    },
    { status: res.status }
  );
}
