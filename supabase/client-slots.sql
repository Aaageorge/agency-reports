-- Client slot enforcement: soft delete + consumed_client_slots.
-- Run in the Supabase SQL editor. Safe to re-run.
--
-- Rules:
--  * Deleting a client sets deleted_at — the row is hidden by RLS but the
--    slot stays consumed (consumed_client_slots is never decremented).
--  * consumed_client_slots lives on subscriptions (one row per agency).
--  * client_audit_log records client lifecycle actions.

-- 1. Soft-delete columns on clients -------------------------------------
alter table public.clients
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users (id) on delete set null;

create index if not exists idx_clients_deleted_at on public.clients (deleted_at)
  where deleted_at is not null;

-- 2. Hide soft-deleted clients from all authenticated/anon selects ------
-- Restrictive policy: ANDs with existing permissive policies, so deleted
-- rows disappear from every SELECT (dashboard, public report, API) while
-- service-role/admin queries still see them.
drop policy if exists "clients_hide_deleted" on public.clients;
create policy "clients_hide_deleted" on public.clients
  as restrictive
  for select
  using (deleted_at is null);

-- 3. Slot counter on subscriptions --------------------------------------
alter table public.subscriptions
  add column if not exists consumed_client_slots integer not null default 0;

-- Backfill: every client that exists today consumed a slot, including ones
-- hard-deleted in the past is unknowable — count what remains.
update public.subscriptions s
set consumed_client_slots = (
  select count(*)::int
  from public.clients c
  where c.agency_id = s.agency_id
)
where exists (
  select 1 from public.clients c where c.agency_id = s.agency_id
);

-- 4. client_audit_log ----------------------------------------------------
create table if not exists public.client_audit_log (
  id uuid default gen_random_uuid() primary key,
  agency_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  action text not null,               -- client_created | client_deleted | client_restored | slots_reset
  actor_id uuid references auth.users (id) on delete set null,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_client_audit_log_agency
  on public.client_audit_log (agency_id, created_at desc);
create index if not exists idx_client_audit_log_client
  on public.client_audit_log (client_id);

alter table public.client_audit_log enable row level security;

drop policy if exists "client_audit_agency_read" on public.client_audit_log;
create policy "client_audit_agency_read" on public.client_audit_log
  for select using (agency_id = auth.uid());

drop policy if exists "client_audit_agency_insert" on public.client_audit_log;
create policy "client_audit_agency_insert" on public.client_audit_log
  for insert with check (agency_id = auth.uid());

drop policy if exists "client_audit_admin_read" on public.client_audit_log;
create policy "client_audit_admin_read" on public.client_audit_log
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

notify pgrst, 'reload schema';
