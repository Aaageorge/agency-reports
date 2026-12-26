import { NextResponse } from "next/server";
import JSZip from "jszip";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { buildExportBundle } from "@/lib/account";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// GET /api/account/export — GDPR data portability. Returns a ZIP containing
// every record we store about the account as JSON files.
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const service = createServiceClient();
  const bundle = await buildExportBundle(service, user.id);

  const zip = new JSZip();
  zip.file("profile.json", JSON.stringify(bundle.account, null, 2));
  zip.file("clients.json", JSON.stringify(bundle.clients, null, 2));
  zip.file("integrations.json", JSON.stringify(bundle.integrations, null, 2));
  zip.file("team-members.json", JSON.stringify(bundle.team_members, null, 2));
  zip.file("api-keys.json", JSON.stringify(bundle.api_keys, null, 2));
  zip.file("sync-logs.json", JSON.stringify(bundle.sync_logs, null, 2));
  zip.file("README.txt", bundle.note);

  const buffer = await zip.generateAsync({ type: "nodebuffer" });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="agency-reports-export-${new Date()
        .toISOString()
        .slice(0, 10)}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
