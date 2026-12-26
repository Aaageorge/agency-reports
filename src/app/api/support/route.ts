import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getAgencyContext } from "@/lib/team";
import { effectivePlanId } from "@/lib/plan-access";
import { parseBody } from "@/lib/validation";
import { rateLimit, apiLimiter } from "@/lib/rate-limit";
import { sendEmail, emailEnabled } from "@/lib/email";

const supportBody = z.object({
  subject: z.string().min(3).max(200),
  message: z.string().min(10).max(5000),
});

// POST /api/support — create a support ticket. Returns a ticket reference
// immediately (auto-responder). Email delivery requires an ESP; until then
// tickets are stored and visible to admins.
export async function POST(request: Request) {
  const limited = await rateLimit(request, apiLimiter);
  if (limited) return limited;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = await parseBody(request, supportBody);
  if (!parsed.ok) return parsed.response;

  const ctx = await getAgencyContext(user.id);
  const service = createServiceClient();
  const { data: sub } = await service
    .from("subscriptions")
    .select("plan, status")
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();
  const plan = effectivePlanId(sub);

  const ticketRef = `TCK-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const { error } = await service.from("support_tickets").insert({
    ticket_ref: ticketRef,
    agency_id: ctx.agencyId,
    user_id: user.id,
    email: user.email ?? null,
    subject: parsed.data.subject,
    message: parsed.data.message,
    plan,
    priority: plan === "agency" ? "priority" : "normal",
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Auto-responder with the ticket reference (Resend; skipped if not configured).
  if (emailEnabled() && user.email) {
    const slaText =
      plan === "agency" ? "within 4 hours" : plan === "pro" ? "within 24 hours" : "as soon as possible";
    void sendEmail({
      to: user.email,
      subject: `We received your request — ${ticketRef}`,
      html: `<p>Hi,</p><p>Thanks for contacting Agency Reports support. Your ticket <b>${ticketRef}</b> has been created (${plan} plan — priority: ${plan === "agency" ? "priority" : "normal"}).</p><p>Expected response time: ${slaText}. Reply to this email to add more details.</p><p>— Agency Reports Support</p>`,
      text: `Ticket ${ticketRef} created. Expected response: ${slaText}.`,
    });
  }

  return NextResponse.json({
    ok: true,
    ticket_ref: ticketRef,
    priority: plan === "agency" ? "priority" : "normal",
    sla: plan === "agency" ? "< 4h" : plan === "pro" ? "< 24h" : "best effort",
  });
}
