-- Multi-template support: a client can have the primary report
-- (template_id / template_sections) plus additional applied templates.
-- Run once in the Supabase SQL Editor.

alter table public.clients
  add column if not exists templates_applied jsonb not null default '[]'::jsonb;
