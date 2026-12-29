-- Fix: auth user deletion fails with "Database error deleting user"
--
-- Root cause: public.clients.user_id has a FK to auth.users(id) WITHOUT
-- ON DELETE CASCADE/SET NULL (column was added directly in the dashboard,
-- not via repo migrations). Deleting an auth user who owns clients rows
-- violates the constraint, so deletion fails from ALL paths:
--   - site self-delete (/api/account/delete)
--   - admin panel (/api/admin-panel/users action=delete)
--   - Supabase Dashboard -> Authentication -> Users -> Delete
--
-- Fix: recreate the FK with ON DELETE SET NULL so the auth user can be
-- deleted and client rows keep their (already anonymized) data.
-- Idempotent: safe to run multiple times.

do $$
declare
  cname text;
begin
  select con.conname into cname
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'public'
    and rel.relname = 'clients'
    and con.contype = 'f'
    and pg_get_constraintdef(con.oid) ilike '%user_id%';

  if cname is not null then
    execute format('alter table public.clients drop constraint %I', cname);
  end if;
end $$;

alter table public.clients
  add constraint clients_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
