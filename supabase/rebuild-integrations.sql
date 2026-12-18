-- Rebuild integrations subsystem (clean architecture).
-- Canonical metrics table: integration_metrics_daily (metrics jsonb per day).
-- Idempotent: safe to re-run.

begin;

create table if not exists integrations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  client_id uuid,
  platform text not null,
  external_id text not null,
  account_name text,
  access_token text not null,
  token_expires_at timestamptz,
  status text not null default 'active',
  metadata jsonb default '{}'::jsonb,
  last_sync_at timestamptz,
  last_sync_status text,
  last_sync_error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (agency_id, platform, external_id)
);

create table if not exists integration_metrics_daily (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references integrations(id) on delete cascade,
  agency_id uuid not null,
  date date not null,
  metrics jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  unique (integration_id, date)
);

create index if not exists idx_imd_int_date on integration_metrics_daily(integration_id, date);
create index if not exists idx_imd_agency_date on integration_metrics_daily(agency_id, date);

create table if not exists sync_runs (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid references integrations(id) on delete cascade,
  agency_id uuid,
  status text not null default 'running',
  started_at timestamptz default now(),
  finished_at timestamptz,
  rows_written int default 0,
  window_used int,
  error text
);

create index if not exists idx_sync_runs_int on sync_runs(integration_id, started_at desc);

alter table integrations enable row level security;
alter table integration_metrics_daily enable row level security;
alter table sync_runs enable row level security;

drop policy if exists int_select on integrations;
create policy int_select on integrations
  for select using (agency_id = auth.uid());

drop policy if exists imd_select on integration_metrics_daily;
create policy imd_select on integration_metrics_daily
  for select using (agency_id = auth.uid());

-- sync_runs: read-only for agency (writes go through service role).
drop policy if exists sr_select on sync_runs;
create policy sr_select on sync_runs
  for select using (agency_id = auth.uid());

-- Public report access: anon visitors can read integrations + daily metrics,
-- but only for clients whose report is published. The encrypted access_token
-- column stays unreadable for anon/authenticated (service role bypasses).
drop policy if exists int_public_select on integrations;
create policy int_public_select on integrations
  for select to anon using (
    exists (
      select 1 from clients c
      where c.id = integrations.client_id and c.is_published = true
    )
  );

drop policy if exists imd_public_select on integration_metrics_daily;
create policy imd_public_select on integration_metrics_daily
  for select to anon using (
    exists (
      select 1
      from integrations i
      join clients c on c.id = i.client_id
      where i.id = integration_metrics_daily.integration_id
        and c.is_published = true
    )
  );

revoke select (access_token) on integrations from anon, authenticated;

commit;

notify pgrst, 'reload schema';
