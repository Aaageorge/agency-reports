import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-key-auth";
import { rateLimit, hourlyApiLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const QUOTA: Record<string, number> = { pro: 100, agency: 1000 };

/** Shared auth + quota check for /api/v1/*. Returns context or a Response. */
export async function v1Auth(request: Request) {
  const auth = await authenticateApiKey(request);
  if (!auth) {
    return {
      error: NextResponse.json(
        { error: "Invalid or missing API key. Send it as 'Authorization: Bearer ar_...'" },
        { status: 401 }
      ),
    };
  }
  const limited = await rateLimit(
    request,
    hourlyApiLimiter(QUOTA[auth.plan] ?? 100),
    `key:${auth.keyId}`
  );
  if (limited) return { error: limited };
  return { auth };
}
