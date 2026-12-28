-- Member read access to agency data (metrics, integrations, subscriptions).
-- Run AFTER team-api-sync.sql. Members (admin + viewer) can SELECT rows
-- belonging to their agency; writes remain owner-only / API-gated.

-- 1. metrics_daily ---------------------------------------------------------
drop policy if exists "metrics_member_select" on public.metrics_daily;
create policy "metrics_member_select" on public.metrics_daily
  for select using (
    exists (
      select 1 from public.clients c
      where c.id = metrics_daily.client_id
        and exists (
          select 1 from public.team_members m
          where m.agency_id = c.agency_id
            and m.user_id = auth.uid()
            and m.status = 'active'
        )
    )
    or exists (
      select 1 from public.team_members m
      where m.agency_id = metrics_daily.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 2. metrics_breakdown -----------------------------------------------------
drop policy if exists "breakdown_member_select" on public.metrics_breakdown;
create policy "breakdown_member_select" on public.metrics_breakdown
  for select using (
    exists (
      select 1 from public.clients c
      where c.id = metrics_breakdown.client_id
        and exists (
          select 1 from public.team_members m
          where m.agency_id = c.agency_id
            and m.user_id = auth.uid()
            and m.status = 'active'
        )
    )
    or exists (
      select 1 from public.team_members m
      where m.agency_id = metrics_breakdown.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 3. campaign_metrics_daily -------------------------------------------------
drop policy if exists "campaign_metrics_member_select" on public.campaign_metrics_daily;
create policy "campaign_metrics_member_select" on public.campaign_metrics_daily
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = campaign_metrics_daily.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 4. integration_metrics_daily ----------------------------------------------
drop policy if exists "integration_metrics_member_select" on public.integration_metrics_daily;
create policy "integration_metrics_member_select" on public.integration_metrics_daily
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = integration_metrics_daily.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 5. integrations ------------------------------------------------------------
drop policy if exists "integrations_member_select" on public.integrations;
create policy "integrations_member_select" on public.integrations
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = integrations.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 6. sync_runs ---------------------------------------------------------------
drop policy if exists "sync_runs_member_select" on public.sync_runs;
create policy "sync_runs_member_select" on public.sync_runs
  for select using (
    exists (
      select 1 from public.integrations i
      join public.team_members m on m.agency_id = i.agency_id
      where i.id = sync_runs.integration_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- 7. subscriptions (members need plan visibility) ----------------------------
drop policy if exists "subscriptions_member_select" on public.subscriptions;
create policy "subscriptions_member_select" on public.subscriptions
  for select using (
    exists (
      select 1 from public.team_members m
      where m.agency_id = subscriptions.agency_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );
