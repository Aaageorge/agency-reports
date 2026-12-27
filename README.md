# AgencyReports

White-label client reporting dashboard for digital agencies. Connect ad accounts, brand reports with client logos/colors, and share live public report links.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS + shadcn-style UI components
- Supabase (PostgreSQL + Auth + Storage)
- Recharts for analytics visualizations
- Framer Motion animations
- Lemon Squeezy billing

## Getting started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Set up Supabase**
   - Create a project at [supabase.com](https://supabase.com)
   - Run `supabase/schema.sql` in the SQL editor (creates tables, RLS policies, `logos` storage bucket, and the auto-profile trigger)
   - In **Authentication → Providers**, enable Google OAuth and add `${NEXT_PUBLIC_SITE_URL}/auth/callback` as a redirect URL

3. **Configure environment variables**

   ```bash
   cp .env.example .env.local
   ```

   Fill in your Supabase URL/keys and Lemon Squeezy credentials (API key, store ID, variant IDs per plan, webhook secret).

4. **Run the dev server**

   ```bash
   npm run dev
   ```

5. **Seed demo analytics** (optional — populates charts with sample data)

   ```bash
   CLIENT_ID=<client_uuid> SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed:demo
   ```

## Project structure

```
src/
  app/
    (auth)/          login & signup pages
    (app)/           authenticated app (dashboard, billing, client setup)
    client/[slug]/   public white-label report
    api/             clients CRUD, public report JSON, billing, webhooks
  components/        UI kit + feature components
  lib/               supabase clients, types, plans, report aggregation
supabase/schema.sql  database schema + RLS
scripts/seed-demo.mjs  demo analytics generator
```

## Notes

- Public reports live at `/client/<slug>` and only render when `is_published = true`.
- Report data refreshes every 5 minutes via `/api/reports/[slug]`.
- Subscription state is managed by the Lemon Squeezy webhook (`/api/webhooks/lemon-squeezy`).
- GA4 / Meta Ads credential fields are stored on each client; wire up a scheduled sync job (e.g. Vercel Cron → Supabase Edge Function) to populate `metrics_daily` / `metrics_breakdown`.

## Email setup (Resend)

Transactional email (support auto-replies, team invites, sync-failure alerts,
payment-failed dunning, account-deletion confirmation) uses Resend.

1. Create a free account at https://resend.com (3,000 emails/month free).
2. **Verify your domain**: Domains → Add Domain → add the DNS records Resend
   shows you (SPF/DKIM). Until verified, Resend only delivers to your own
   account email via `onboarding@resend.dev`.
3. Set env vars:
   - `RESEND_API_KEY` — API key from Resend → API Keys
   - `EMAIL_FROM` — e.g. `Agency Reports <support@agency-reports.com>`
     (must be on a verified domain)
4. Redeploy. All email features degrade gracefully without these vars —
   nothing breaks, emails are just skipped.

## Rate limiting

- With `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`: shared
  sliding-window limits across all serverless instances (recommended).
- Without them: an in-memory per-instance limiter is used — limits still
  enforced, but counters reset per instance.

## Error monitoring (Sentry)

- Set `SENTRY_DSN` (from sentry.io) to enable. Without it, Sentry init is a
  no-op and the app runs normally.
- Verify with `GET /api/sentry-test?throw=1` after deploy.

## Health check

- `GET /api/health` returns `{ status, checks }` — use for uptime monitors.
