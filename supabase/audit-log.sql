-- Audit log table. Run in the Supabase SQL editor AFTER
-- add-admin-role.sql and harden-admin-rls.sql.
--
-- Writes go through the service-role client only (src/lib/audit.ts),
-- which bypasses RLS. No INSERT/UPDATE/DELETE policies = nobody can
-- write via the anon/authenticated keys.

create table if not exists public.audit_log (
  id uuid default gen_random_uuid() primary key,
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz default now()
);

create index if not exists idx_audit_log_created on public.audit_log (created_at desc);
create index if not exists idx_audit_log_actor on public.audit_log (actor_id);
create index if not exists idx_audit_log_action on public.audit_log (action);

alter table public.audit_log enable row level security;

drop policy if exists "admin_read_audit" on public.audit_log;
create policy "admin_read_audit" on public.audit_log
  for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
