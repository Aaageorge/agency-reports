-- Device fingerprinting: detect multi-account abuse on the free tier.
-- Run in the Supabase SQL editor. Safe to re-run.
--
-- NOTE: unique is (fingerprint_hash, user_id) — NOT fingerprint_hash alone —
-- so a second account on the same device gets its own row and the
-- "different user_id" check can actually detect the shared device.

create table if not exists public.device_fingerprints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  fingerprint_hash text not null,
  device_info jsonb not null default '{}'::jsonb,
  ip_address text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (fingerprint_hash, user_id)
);

create index if not exists idx_device_fp_hash on public.device_fingerprints (fingerprint_hash);
create index if not exists idx_device_fp_user on public.device_fingerprints (user_id);

alter table public.device_fingerprints enable row level security;

drop policy if exists "device_fp_select_own" on public.device_fingerprints;
create policy "device_fp_select_own" on public.device_fingerprints
  for select using (auth.uid() = user_id);

drop policy if exists "device_fp_insert_own" on public.device_fingerprints;
create policy "device_fp_insert_own" on public.device_fingerprints
  for insert with check (auth.uid() = user_id);

drop policy if exists "device_fp_update_own" on public.device_fingerprints;
create policy "device_fp_update_own" on public.device_fingerprints
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "device_fp_delete_own" on public.device_fingerprints;
create policy "device_fp_delete_own" on public.device_fingerprints
  for delete using (auth.uid() = user_id);

-- Suspicion flags on profiles --------------------------------------------
alter table public.profiles
  add column if not exists is_suspicious boolean not null default false,
  add column if not exists suspicious_reason text,
  add column if not exists abuse_blocked boolean not null default false;

create index if not exists idx_profiles_suspicious
  on public.profiles (is_suspicious) where is_suspicious;

notify pgrst, 'reload schema';
