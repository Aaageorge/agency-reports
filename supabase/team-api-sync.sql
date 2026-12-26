-- Team management, API keys, sync logs.
-- Adapted to this schema: "organization" == the agency owner's profile id
-- (subscriptions.agency_id / clients.agency_id reference auth.users/profiles).
-- Run in the Supabase SQL editor. Safe to re-run.

-- 1. team_members ---------------------------------------------------------
-- agency_id  = owner (the paying account, profiles.id)
-- user_id    = member's auth user (null until invite accepted)
-- email      = invite target; UNIQUE per agency so re-invites upsert
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  email text not null,
  role text not null default 'viewer' check (role in ('admin', 'viewer')),
  status text not null default 'invited' check (status in ('invited', 'active', 'removed')),
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  unique (agency_id, email)
);

create index if not exists idx_team_members_agency on public.team_members (agency_id);
create index if not exists idx_team_members_user on public.team_members (user_id);

alter table public.team_members enable row level security;

-- Owner sees/manages their team's roster; active members see their own row.
drop policy if exists "team_select" on public.team_members;
create policy "team_select" on public.team_members
  for select using (agency_id = auth.uid() or user_id = auth.uid());

drop policy if exists "team_insert_owner" on public.team_members;
create policy "team_insert_owner" on public.team_members
  for insert with check (agency_id = auth.uid() and invited_by = auth.uid());

drop policy if exists "team_update_owner" on public.team_members;
create policy "team_update_owner" on public.team_members
  for update using (agency_id = auth.uid()) with check (agency_id = auth.uid());

drop policy if exists "team_delete_owner" on public.team_members;
create policy "team_delete_owner" on public.team_members
  for delete using (agency_id = auth.uid());

-- 2. api_keys -------------------------------------------------------------
-- key_hash = sha256 of the raw key (raw key shown once at creation).
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  key_prefix text not null,           -- first 8 chars for display (ar_live_xxxx)
  last_used_at timestamptz,
  request_count int not null default 0,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists idx_api_keys_agency on public.api_keys (agency_id);

alter table public.api_keys enable row level security;

-- Owner-only: keys are secrets, members must not read them.
drop policy if exists "api_keys_owner" on public.api_keys;
create policy "api_keys_owner" on public.api_keys
  for all using (agency_id = auth.uid()) with check (agency_id = auth.uid());

-- 3. sync_logs ------------------------------------------------------------
create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  integration_id uuid,
  platform text,
  status text not null check (status in ('success', 'failed', 'partial')),
  records_synced int not null default 0,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sync_logs_agency on public.sync_logs (agency_id, created_at desc);
create index if not exists idx_sync_logs_client on public.sync_logs (client_id);

alter table public.sync_logs enable row level security;

drop policy if exists "sync_logs_owner_read" on public.sync_logs;
create policy "sync_logs_owner_read" on public.sync_logs
  for select using (agency_id = auth.uid());

-- Members may read sync logs of their agency (useful for viewers).
drop policy if exists "sync_logs_member_read" on public.sync_logs;
create policy "sync_logs_member_read" on public.sync_logs
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = sync_logs.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- No insert policy: only the service role (which bypasses RLS) writes logs.

-- 4. Member read access to clients (viewers + admins see agency data) ----
-- Write policies stay owner-only at RLS level; role enforcement for writes
-- happens in API routes via getAgencyContext().
drop policy if exists "clients_member_select" on public.clients;
create policy "clients_member_select" on public.clients
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = clients.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 5. support_tickets -------------------------------------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_ref text not null unique,          -- e.g. TCK-2026-000123
  agency_id uuid references public.profiles (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  email text,
  subject text not null,
  message text not null,
  plan text not null default 'free',
  priority text not null default 'normal' check (priority in ('normal', 'priority')),
  status text not null default 'open' check (status in ('open', 'pending', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_agency on public.support_tickets (agency_id, created_at desc);

alter table public.support_tickets enable row level security;

drop policy if exists "support_tickets_owner" on public.support_tickets;
create policy "support_tickets_owner" on public.support_tickets
  for all using (agency_id = auth.uid() or user_id = auth.uid())
  with check (agency_id = auth.uid() or user_id = auth.uid());

-- 4b. Admin write access ---------------------------------------------------
-- Active 'admin' members may create/edit clients and integrations inside
-- the owner's agency. Viewers stay read-only. Billing/team stay owner-only
-- (no policies grant members access to subscriptions/team management).

-- clients: admin members can insert/update/delete rows for their agency
drop policy if exists "clients_admin_insert" on public.clients;
create policy "clients_admin_insert" on public.clients
  for insert with check (
    exists (
      select 1 from public.team_members m
      where m.agency_id = clients.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role = 'admin'
    )
  );

drop policy if exists "clients_admin_update" on public.clients;
create policy "clients_admin_update" on public.clients
  for update using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = clients.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role = 'admin'
    )
  ) with check (
    exists (
      select 1 from public.team_members m
      where m.agency_id = clients.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role = 'admin'
    )
  );

drop policy if exists "clients_admin_delete" on public.clients;
create policy "clients_admin_delete" on public.clients
  for delete using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = clients.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role = 'admin'
    )
  );

-- integrations (platform connections): same admin-member access
drop policy if exists "integrations_admin_all" on public.integrations;
create policy "integrations_admin_all" on public.integrations
  for all using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = integrations.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role = 'admin'
    )
  ) with check (
    exists (
      select 1 from public.team_members m
      where m.agency_id = integrations.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
        and m.role = 'admin'
    )
  );

-- members (admin + viewer) can read integrations of their agency
drop policy if exists "integrations_member_select" on public.integrations;
create policy "integrations_member_select" on public.integrations
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = integrations.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

notify pgrst, 'reload schema';
