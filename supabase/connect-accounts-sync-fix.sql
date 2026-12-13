-- Follow-up for connect-accounts: last-sync bookkeeping columns on integrations.
-- Safe to re-run.

alter table public.integrations add column if not exists last_sync_at timestamptz;
alter table public.integrations add column if not exists last_sync_status text;
alter table public.integrations add column if not exists last_rows_written int;
alter table public.integrations add column if not exists last_sync_error text;
