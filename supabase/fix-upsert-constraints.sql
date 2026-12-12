-- Fix: "there is no unique or constraint matching the ON CONFLICT specification"
-- Run this ONCE in the Supabase SQL Editor.
--
-- Cause: metrics_daily / metrics_breakdown were created before the primary
-- keys existed (CREATE TABLE IF NOT EXISTS skips existing tables), so the
-- upserts in /api/clients/[id]/import and /sync have no constraint to match.

-- 1) Remove duplicate rows (keeps one row per key)
delete from public.metrics_daily a
using public.metrics_daily b
where a.client_id = b.client_id
  and a.date = b.date
  and a.ctid < b.ctid;

delete from public.metrics_breakdown a
using public.metrics_breakdown b
where a.client_id = b.client_id
  and a.date = b.date
  and a.kind = b.kind
  and a.name = b.name
  and a.ctid < b.ctid;

-- 2) Add unique indexes that ON CONFLICT can match
create unique index if not exists metrics_daily_client_date_uidx
  on public.metrics_daily (client_id, date);

create unique index if not exists metrics_breakdown_client_date_kind_name_uidx
  on public.metrics_breakdown (client_id, date, kind, name);
