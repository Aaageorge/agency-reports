import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { decryptToken } from "@/lib/token-crypto";
import { getAgencyContext } from "@/lib/team";

export const dynamic = "force-dynamic";

interface PickerAccount {
  key: string;
  platform: "meta_ads" | "facebook_page" | "instagram";
  externalId: string;
  name: string;
  detail?: string;
}

// GET /api/integrations/picker?sessionId=... — returns the discovered Meta
// accounts for an OAuth picker session. Tokens stay server-side.
export async function GET(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);

  const sessionId = new URL(request.url).searchParams.get("sessionId") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
    return NextResponse.json({ error: "Invalid session" }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: row } = await service
    .from("integration_picker_sessions")
    .select("id, agency_id, provider, payload, expires_at")
    .eq("id", sessionId)
    .maybeSingle();

  if (
    !row ||
    row.agency_id !== ctx.agencyId ||
    row.provider !== "meta" ||
    new Date(row.expires_at).getTime() < Date.now()
  ) {
    return NextResponse.json({ error: "Picker session expired" }, { status: 410 });
  }

  try {
    const payload = JSON.parse(decryptToken(row.payload)) as {
      tokenOwner?: string | null;
      tokenExpiresAt?: string | null;
      accounts: PickerAccount[];
    };
    return NextResponse.json({
      tokenOwner: payload.tokenOwner ?? null,
      tokenExpiresAt: payload.tokenExpiresAt ?? null,
      accounts: (payload.accounts ?? []).map((a) => ({
        key: a.key,
        platform: a.platform,
        externalId: a.externalId,
        name: a.name,
        detail: a.detail,
      })),
    });
  } catch {
    return NextResponse.json({ error: "Could not read picker session" }, { status: 500 });
  }
}
