-- Remove the Connect-accounts (OAuth) system entirely.
-- The product now relies on CSV/Excel imports into metrics_daily.
-- Safe to run once — drops only integration tables and legacy credential columns.

begin;

drop table if exists public.integration_picker_sessions;
drop table if exists public.sync_runs;
drop table if exists public.integration_metrics_daily;
drop table if exists public.integration_metrics;
drop table if exists public.integrations;

-- Legacy per-client credential fields (GA4 service account / Meta token).
alter table public.clients drop column if exists ga4_property_id;
alter table public.clients drop column if exists ga4_service_account;
alter table public.clients drop column if exists meta_ad_account_id;
alter table public.clients drop column if exists meta_access_token;

commit;
