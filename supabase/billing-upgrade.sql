-- Billing columns for Stripe subscription state. Run in Supabase SQL editor.
-- Safe to re-run.

alter table public.subscriptions
  add column if not exists stripe_price_id text,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists billing_interval text; -- 'month' | 'year'

notify pgrst, 'reload schema';
