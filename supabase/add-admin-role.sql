-- Adds an admin role to profiles. Run once in the Supabase SQL editor.
--
-- After running, promote your own account:
--   update public.profiles set role = 'admin'
--   where id = '<your-auth-user-uuid>';  -- find it in Authentication > Users

alter table public.profiles
  add column if not exists role text not null default 'user';

do $$
begin
  alter table public.profiles
    add constraint profiles_role_check check (role in ('user', 'admin'));
exception
  when duplicate_object then null;
end $$;
