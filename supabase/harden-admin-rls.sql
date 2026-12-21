-- Admin hardening: role immutability + admin read policies.
-- Run once in the Supabase SQL editor AFTER add-admin-role.sql.
--
-- Why a security-definer function: a policy that subqueries profiles
-- on profiles itself triggers infinite RLS recursion. This function
-- bypasses RLS and returns only the caller's own role.

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

-- ============ profiles ============

-- SELECT: own profile OR any profile if caller is admin
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Admins can view all profiles"
  on public.profiles for select using (public.current_user_role() = 'admin');

-- INSERT: own profile only, and role must stay 'user' (no self-promotion)
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and coalesce(role, 'user') = 'user');

-- UPDATE (self): own row only, and role may NOT change
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.current_user_role());

-- UPDATE (admin): admins can update any profile including roles
drop policy if exists "Admins can update profiles" on public.profiles;
create policy "Admins can update profiles"
  on public.profiles for update
  using (public.current_user_role() = 'admin')
  with check (true);

-- ============ Admin read access on tenant tables ============
-- Owners already have full access via existing policies; these add
-- SELECT for admins so admin tooling can read cross-tenant data with
-- the anon/authenticated client if ever needed. (The /admin page uses
-- the service-role client, which bypasses RLS regardless.)

do $$
declare
  t text;
begin
  foreach t in array array[
    'clients', 'subscriptions', 'metrics_daily', 'metrics_breakdown',
    'integrations', 'integration_metrics_daily', 'sync_runs'
  ]
  loop
    execute format('drop policy if exists "Admins can read %I" on public.%I', t, t);
    execute format(
      'create policy "Admins can read %I" on public.%I for select using (public.current_user_role() = ''admin'')',
      t, t
    );
  end loop;
end $$;
