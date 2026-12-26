import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

export const dynamic = "force-dynamic";

// GET /api/sentry-test?throw=1 — verify the Sentry pipeline end-to-end.
// Without ?throw it just reports a test message and returns config status.
export async function GET(request: Request) {
  const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) {
    return NextResponse.json(
      { configured: false, message: "SENTRY_DSN is not set — Sentry is disabled" },
      { status: 200 }
    );
  }

  if (new URL(request.url).searchParams.get("throw") === "1") {
    // Throwing exercises onRequestError + the error boundary path.
    throw new Error("Sentry test error — safe to ignore");
  }

  const eventId = Sentry.captureMessage("Sentry test message — safe to ignore", "info");
  return NextResponse.json({ configured: true, eventId });
}
