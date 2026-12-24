-- Campaign-level daily metrics for Meta Ads integrations.
-- Mirrors integration_metrics_daily RLS: agency-scoped writes, public read
-- only for integrations assigned to published clients.
-- Run in the Supabase SQL editor. Safe to re-run.

create table if not exists public.campaign_metrics_daily (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations (id) on delete cascade,
  agency_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  campaign_id text not null,
  campaign_name text,
  date date not null,
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (integration_id, campaign_id, date)
);

create index if not exists campaign_metrics_daily_client_idx
  on public.campaign_metrics_daily (client_id, date);
create index if not exists campaign_metrics_daily_integration_idx
  on public.campaign_metrics_daily (integration_id, campaign_id, date);
create index if not exists campaign_metrics_daily_agency_idx
  on public.campaign_metrics_daily (agency_id, date);

alter table public.campaign_metrics_daily enable row level security;

drop policy if exists "Owners manage campaign metrics" on public.campaign_metrics_daily;
create policy "Owners manage campaign metrics"
  on public.campaign_metrics_daily for all using (agency_id = auth.uid())
  with check (agency_id = auth.uid());

drop policy if exists "Public view campaign metrics of published client integrations" on public.campaign_metrics_daily;
create policy "Public view campaign metrics of published client integrations"
  on public.campaign_metrics_daily for select to anon using (
    client_id is not null and exists (
      select 1 from public.clients c
      where c.id = campaign_metrics_daily.client_id and c.is_published = true
    )
  );

notify pgrst, 'reload schema';
