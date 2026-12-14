-- Ensure public (anon) read access to PUBLISHED clients + their metrics.
-- Without these policies /client/[slug] returns 404 even when is_published=true.
-- Idempotent: safe to run multiple times.

begin;

drop policy if exists "Public can view published clients" on public.clients;
create policy "Public can view published clients"
  on public.clients for select using (is_published = true);

drop policy if exists "Metrics access via client ownership or publication" on public.metrics_daily;
create policy "Metrics access via client ownership or publication"
  on public.metrics_daily for select using (
    exists (
      select 1 from public.clients c
      where c.id = client_id
        and (c.agency_id = auth.uid() or c.is_published = true)
    )
  );

drop policy if exists "Breakdown access via client ownership or publication" on public.metrics_breakdown;
create policy "Breakdown access via client ownership or publication"
  on public.metrics_breakdown for select using (
    exists (
      select 1 from public.clients c
      where c.id = client_id
        and (c.agency_id = auth.uid() or c.is_published = true)
    )
  );

commit;
