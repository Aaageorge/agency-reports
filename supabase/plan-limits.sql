-- Plan limits reference table. Mirrors src/lib/plan-access.ts PLAN_LIMITS.
-- Keyed by plan slug (subscriptions.plan is text, not a FK to a plans table).
-- Readable by all authenticated users; writable only via service role / SQL editor.
-- Safe to re-run.

create table if not exists public.plan_limits (
  plan text primary key,
  max_clients int not null,
  max_platforms int not null,          -- distinct platform families
  max_team_members int not null,
  white_label boolean not null default false,
  api_access boolean not null default false,
  monthly_price_usd numeric(10,2) not null default 0,
  annual_price_usd numeric(10,2) not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.plan_limits enable row level security;

drop policy if exists "Authenticated read plan limits" on public.plan_limits;
create policy "Authenticated read plan limits"
  on public.plan_limits for select to authenticated using (true);

insert into public.plan_limits
  (plan, max_clients, max_platforms, max_team_members, white_label, api_access, monthly_price_usd, annual_price_usd)
values
  ('free',    1,  1, 999999, false, false, 0,     0),
  ('starter', 3,  4, 1,      false, false, 0,     0),
  ('pro',     5,  4, 999999, true,  true,  49,    470.40),
  ('agency',  20, 4, 999999, true,  true,  79,    758.40)
on conflict (plan) do update set
  max_clients = excluded.max_clients,
  max_platforms = excluded.max_platforms,
  max_team_members = excluded.max_team_members,
  white_label = excluded.white_label,
  api_access = excluded.api_access,
  monthly_price_usd = excluded.monthly_price_usd,
  annual_price_usd = excluded.annual_price_usd,
  updated_at = now();

notify pgrst, 'reload schema';
