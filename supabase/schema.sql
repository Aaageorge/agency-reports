-- AgencyReports database schema
-- Run this in the Supabase 3 editor (or via `supabase db push`).

-- ============ Profiles ============
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  agency_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- ============ Clients ============
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text not null unique,
  logo_url text,
  primary_color text not null default '#1e40af',
  secondary_color text not null default '#64748b',
  ga4_property_id text,
  ga4_service_account jsonb,
  meta_ad_account_id text,
  meta_access_token text,
  is_published boolean not null default false,
  template_id text,
  template_sections jsonb,
  templates_applied jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clients_agency_id_idx on public.clients (agency_id);
create index if not exists clients_slug_idx on public.clients (slug);

alter table public.clients enable row level security;

-- Owners have full access
drop policy if exists "Owners manage their clients" on public.clients;
create policy "Owners manage their clients"
  on public.clients for all using (auth.uid() = agency_id)
  with check (auth.uid() = agency_id);

-- Anyone can view published clients (public reports)
drop policy if exists "Public can view published clients" on public.clients;
create policy "Public can view published clients"
  on public.clients for select using (is_published = true);

-- ============ Daily metrics ============
create table if not exists public.metrics_daily (
  client_id uuid not null references public.clients (id) on delete cascade,
  date date not null,
  sessions integer not null default 0,
  users integer not null default 0,
  pageviews integer not null default 0,
  conversions integer not null default 0,
  revenue numeric(12, 2) not null default 0,
  spend numeric(12, 2) not null default 0,
  primary key (client_id, date)
);

create table if not exists public.metrics_breakdown (
  client_id uuid not null references public.clients (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('source', 'page')),
  name text not null,
  value integer not null default 0,
  primary key (client_id, date, kind, name)
);

alter table public.metrics_daily enable row level security;
alter table public.metrics_breakdown enable row level security;

-- Owners see all metrics for their clients; public sees metrics of published clients
drop policy if exists "Metrics access via client ownership or publication" on public.metrics_daily;
create policy "Metrics access via client ownership or publication"
  on public.metrics_daily for select using (
    exists (
      select 1 from public.clients c
      where c.id = client_id
        and (c.agency_id = auth.uid() or c.is_published = true)
    )
  );

drop policy if exists "Breakdown access via client ownership or publication" on public.metrics_breakdown;
create policy "Breakdown access via client ownership or publication"
  on public.metrics_breakdown for select using (
    exists (
      select 1 from public.clients c
      where c.id = client_id
        and (c.agency_id = auth.uid() or c.is_published = true)
    )
  );

-- ============ Subscriptions ============
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null unique references public.profiles (id) on delete cascade,
  plan text not null default 'starter',
  status text not null default 'none',
  lemon_customer_id text,
  lemon_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "Users manage own subscription" on public.subscriptions;
create policy "Users manage own subscription"
  on public.subscriptions for all using (auth.uid() = agency_id)
  with check (auth.uid() = agency_id);

-- ============ Storage: logos bucket ============
insert into storage.buckets (id, name, public)
values ('logos', 'logos', true)
on conflict (id) do nothing;

drop policy if exists "Public read logos" on storage.objects;
create policy "Public read logos"
  on storage.objects for select using (bucket_id = 'logos');

drop policy if exists "Owners upload logos" on storage.objects;
create policy "Owners upload logos"
  on storage.objects for insert with check (
    bucket_id = 'logos' and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Owners update logos" on storage.objects;
create policy "Owners update logos"
  on storage.objects for update using (
    bucket_id = 'logos' and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Owners delete logos" on storage.objects;
create policy "Owners delete logos"
  on storage.objects for delete using (
    bucket_id = 'logos' and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============ Auto-create profile on signup ============
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, agency_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'agency_name', ''));
  insert into public.subscriptions (agency_id, plan, status)
  values (new.id, 'starter', 'trialing');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ Integration columns (safe to re-run) ============
alter table public.clients add column if not exists ga4_service_account jsonb;
alter table public.clients add column if not exists meta_access_token text;
alter table public.metrics_daily add column if not exists spend numeric(12, 2) not null default 0;

-- ============ User isolation hardening (safe to re-run) ============
alter table public.metrics_daily add column if not exists agency_id uuid references public.profiles (id) on delete cascade;
alter table public.metrics_breakdown add column if not exists agency_id uuid references public.profiles (id) on delete cascade;
create index if not exists metrics_daily_agency_idx on public.metrics_daily (agency_id);

-- Owners can write metrics for their own clients
drop policy if exists "Owners write metrics_daily" on public.metrics_daily;
create policy "Owners write metrics_daily"
  on public.metrics_daily for all using (
    exists (select 1 from public.clients c where c.id = client_id and c.agency_id = auth.uid())
  ) with check (
    exists (select 1 from public.clients c where c.id = client_id and c.agency_id = auth.uid())
  );

drop policy if exists "Owners write metrics_breakdown" on public.metrics_breakdown;
create policy "Owners write metrics_breakdown"
  on public.metrics_breakdown for all using (
    exists (select 1 from public.clients c where c.id = client_id and c.agency_id = auth.uid())
  ) with check (
    exists (select 1 from public.clients c where c.id = client_id and c.agency_id = auth.uid())
  );

-- ============ Stripe billing columns (safe to re-run) ============
alter table public.subscriptions add column if not exists stripe_customer_id text;
alter table public.subscriptions add column if not exists stripe_subscription_id text;

-- ============ Free plan as default (safe to re-run) ============
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, agency_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'agency_name', ''));
  insert into public.subscriptions (agency_id, plan, status)
  values (new.id, 'free', 'active');
  return new;
end;
$$;
