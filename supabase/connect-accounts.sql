-- Connect accounts: OAuth integrations (Meta + GA4), per-integration daily
-- metrics, sync run log, and short-lived OAuth picker sessions.
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to re-run.

-- ============ Integrations ============
create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  platform text not null check (platform in ('meta_ads','facebook_page','instagram','ga4')),
  external_id text not null,
  account_name text,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  scopes text,
  status text not null default 'active' check (status in ('active','expired','error')),
  metadata jsonb not null default '{}'::jsonb,
  last_sync_at timestamptz,
  last_sync_status text,
  last_sync_error text,
  last_rows_written int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, platform, external_id)
);

-- Backfill columns for DBs created before this revision.
alter table public.integrations add column if not exists last_sync_at timestamptz;
alter table public.integrations add column if not exists last_sync_status text;
alter table public.integrations add column if not exists last_sync_error text;
alter table public.integrations add column if not exists last_rows_written int;
alter table public.integrations add column if not exists refresh_token text;
alter table public.integrations add column if not exists scopes text;
alter table public.integrations add column if not exists token_expires_at timestamptz;
alter table public.integrations add column if not exists metadata jsonb not null default '{}'::jsonb;
alter table public.integrations add column if not exists status text not null default 'active';

create index if not exists integrations_agency_idx on public.integrations (agency_id);
create index if not exists integrations_client_idx on public.integrations (client_id);

alter table public.integrations enable row level security;

drop policy if exists "Owners manage integrations" on public.integrations;
create policy "Owners manage integrations"
  on public.integrations for all using (agency_id = auth.uid())
  with check (agency_id = auth.uid());

-- Public reports may show WHICH accounts are connected (no token columns —
-- column-level grant below restricts anon to safe columns only).
drop policy if exists "Public view integrations of published clients" on public.integrations;
create policy "Public view integrations of published clients"
  on public.integrations for select to anon using (
    client_id is not null and exists (
      select 1 from public.clients c
      where c.id = integrations.client_id and c.is_published = true
    )
  );

-- ============ Per-integration daily metrics ============
-- NOTE: named integration_metrics_daily because public.metrics_daily already
-- exists (client-scoped report data). agency_id/client_id are denormalized
-- from the parent integration for simple, strict RLS.
create table if not exists public.integration_metrics_daily (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations (id) on delete cascade,
  agency_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  date date not null,
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (integration_id, date)
);

-- Backfill columns for DBs created by rebuild-integrations.sql (no client_id).
alter table public.integration_metrics_daily add column if not exists client_id uuid references public.clients (id) on delete cascade;
alter table public.integration_metrics_daily add column if not exists agency_id uuid references public.profiles (id) on delete cascade;
alter table public.integration_metrics_daily add column if not exists metrics jsonb not null default '{}'::jsonb;

create index if not exists integration_metrics_daily_client_idx
  on public.integration_metrics_daily (client_id, date);
create index if not exists integration_metrics_daily_integration_idx
  on public.integration_metrics_daily (integration_id, date);

alter table public.integration_metrics_daily enable row level security;

drop policy if exists "Owners manage integration metrics" on public.integration_metrics_daily;
create policy "Owners manage integration metrics"
  on public.integration_metrics_daily for all using (agency_id = auth.uid())
  with check (agency_id = auth.uid());

-- Public can read metrics of integrations assigned to published clients.
drop policy if exists "Public view metrics of published client integrations" on public.integration_metrics_daily;
create policy "Public view metrics of published client integrations"
  on public.integration_metrics_daily for select to anon using (
    client_id is not null and exists (
      select 1 from public.clients c
      where c.id = integration_metrics_daily.client_id and c.is_published = true
    )
  );

-- ============ Sync runs ============
create table if not exists public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations (id) on delete cascade,
  agency_id uuid references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running','success','error')),
  error text,
  rows_written int default 0,
  window_used int
);

-- Backfill columns for DBs created before this revision.
alter table public.sync_runs add column if not exists agency_id uuid references public.profiles (id) on delete cascade;
alter table public.sync_runs add column if not exists window_used int;

create index if not exists sync_runs_integration_idx on public.sync_runs (integration_id, started_at desc);

alter table public.sync_runs enable row level security;

drop policy if exists "Owners manage sync runs" on public.sync_runs;
create policy "Owners manage sync runs"
  on public.sync_runs for all using (
    exists (
      select 1 from public.integrations i
      where i.id = sync_runs.integration_id and i.agency_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.integrations i
      where i.id = sync_runs.integration_id and i.agency_id = auth.uid()
    )
  );

-- ============ OAuth picker sessions (server-side only) ============
-- Holds the encrypted picker payload (incl. page tokens) between the OAuth
-- callback and the save call. No policies => only the service role can read.
create table if not exists public.integration_picker_sessions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('meta','google')),
  payload text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.integration_picker_sessions enable row level security;

-- ============ Column-level restriction for anon on integrations ============
-- Anon (public report pages) may only read non-sensitive columns.
revoke select on public.integrations from anon;
grant select (id, client_id, platform, account_name, external_id, status, created_at, updated_at)
  on public.integrations to anon;

-- Tell PostgREST to reload the schema cache.
notify pgrst, 'reload schema';
