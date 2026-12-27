import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createDeletionToken, verifyDeletionToken, deleteAccount } from "@/lib/account";
import { sendEmail, emailEnabled } from "@/lib/email";

export const dynamic = "force-dynamic";

// POST /api/account/delete { confirm: "DELETE" }
// Step 1 of deletion: emails a signed confirmation link (valid 24h).
// When RESEND_API_KEY is not configured we delete immediately — the UI
// still requires typing DELETE, so consent is explicit either way.
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { confirm?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (body.confirm !== "DELETE") {
    return NextResponse.json(
      { error: 'Type "DELETE" in the confirmation field to proceed' },
      { status: 400 }
    );
  }

  if (emailEnabled() && user.email) {
    const { token } = createDeletionToken(user.id);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://agency-reports.vercel.app";
    const link = `${appUrl}/api/account/delete?uid=${user.id}&token=${token}`;
    const result = await sendEmail({
      to: user.email,
      subject: "Confirm your account deletion",
      html: `
        <h2>Confirm account deletion</h2>
        <p>You asked to permanently delete your Agency Reports account. This will:</p>
        <ul>
          <li>Cancel any active subscription (no further charges)</li>
          <li>Delete all clients, integrations, reports, and team data</li>
          <li>Remove your sign-in credentials</li>
        </ul>
        <p><a href="${link}" style="display:inline-block;padding:10px 20px;background:#dc2626;color:#fff;border-radius:6px;text-decoration:none">Permanently delete my account</a></p>
        <p>This link expires in 24 hours. If you didn't request this, ignore this email — your account is safe.</p>
      `,
      text: `Confirm deletion within 24h: ${link}`,
    });
    if (result.ok) {
      return NextResponse.json({ sent: true, email: user.email });
    }
    // Email delivery must NEVER block deletion — log and fall through to
    // immediate deletion (the user already typed DELETE explicitly).
    console.warn("[account-delete] confirmation email failed, deleting immediately", {
      userId: user.id,
      error: result.error,
    });
  }

  // Immediate deletion — reached when Resend is not configured OR the
  // confirmation email could not be delivered.
  const service = createServiceClient();
  try {
    await deleteAccount(service, user.id);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Deletion failed" },
      { status: 500 }
    );
  }
  return NextResponse.json({ deleted: true });
}

// GET /api/account/delete?uid=...&token=...
// The emailed confirmation link lands here and performs the deletion.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const uid = url.searchParams.get("uid");
  const token = url.searchParams.get("token");
  if (!uid || !token || !verifyDeletionToken(uid, token)) {
    return new NextResponse(
      "<h1>Invalid or expired link</h1><p>This deletion link is invalid or older than 24 hours. Request a new one from Settings → Security.</p>",
      { status: 400, headers: { "Content-Type": "text/html" } }
    );
  }

  const service = createServiceClient();
  try {
    await deleteAccount(service, uid);
  } catch (e) {
    console.error("[account-delete] failed", { uid, error: String(e) });
    return new NextResponse(
      "<h1>Deletion failed</h1><p>Something went wrong while deleting your account. Please contact support.</p>",
      { status: 500, headers: { "Content-Type": "text/html" } }
    );
  }

  return new NextResponse(
    "<h1>Account deleted</h1><p>Your account and data have been permanently deleted. You can close this page.</p>",
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}
