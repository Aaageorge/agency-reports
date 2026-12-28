-- Fix: "infinite recursion detected in policy for relation profiles"
--
-- Root cause: the profiles SELECT policy "Admins can view all profiles"
-- calls public.current_user_role(), which must be SECURITY DEFINER.
-- If the function is SECURITY INVOKER (or was recreated without the
-- attribute), its internal `select role from profiles` re-triggers the
-- same policy -> infinite recursion -> every client-side profiles query
-- fails with 500.
--
-- Run ONCE in the Supabase SQL editor. Safe to re-run (idempotent).

-- 1. Force the helper to be SECURITY DEFINER -------------------------------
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

-- 2. Recreate the profiles policies exactly as harden-admin-rls.sql ---------
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Admins can view all profiles"
  on public.profiles for select using (public.current_user_role() = 'admin');

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and coalesce(role, 'user') = 'user');

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.current_user_role());

drop policy if exists "Admins can update profiles" on public.profiles;
create policy "Admins can update profiles"
  on public.profiles for update
  using (public.current_user_role() = 'admin')
  with check (true);

-- 3. Sanity check -----------------------------------------------------------
-- After running, verify in the app: Profile page save should return 200,
-- and `select * from profiles` as the user should not error.
notify pgrst, 'reload schema';
