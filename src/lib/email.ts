// Transactional email via Resend (https://resend.com). No SDK — plain fetch.
// Configure RESEND_API_KEY + EMAIL_FROM (defaults to onboarding@resend.dev,
// which only delivers to the account owner's address until a domain is verified).

const RESEND_URL = "https://api.resend.com/emails";

// Single source of truth for the logo shown at the top of every
// transactional email. PNG (not SVG) because Outlook/Gmail block SVG.
export const EMAIL_LOGO_URL =
  process.env.NEXT_PUBLIC_EMAIL_LOGO_URL ??
  `${process.env.NEXT_PUBLIC_APP_URL ?? "https://agency-reports.app"}/brand/logo-512.png`;

const LOGO_BLOCK = `<div style="text-align:center;padding:24px 0 16px 0;"><img src="${EMAIL_LOGO_URL}" alt="Agency Reports" width="160" style="display:block;margin:0 auto;max-width:160px;height:auto;" /></div>`;

export function emailEnabled(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "RESEND_API_KEY not configured" };
  const from = process.env.EMAIL_FROM ?? "Agency Reports <onboarding@resend.dev>";
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: opts.to,
        subject: opts.subject,
        html: LOGO_BLOCK + opts.html,
        text: opts.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { ok: false, error: `Resend ${res.status}: ${body.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "send failed" };
  }
}
