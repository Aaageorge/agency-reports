import * as Sentry from "@sentry/nextjs";

// Client-side Sentry init. No-op when SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN
// is not configured so local dev and previews work without it.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    tracesSampleRate: 0.1,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  });
}
