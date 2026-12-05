-- Sprint 5 Migration: Automated Continuous Monitoring, Alert Settings & Drift Events
-- Safe to run multiple times (idempotent). Run in Supabase SQL Editor.

-- 1. Track last automated/manual scan timestamp on monitored domains
alter table public.org_domains
  add column if not exists last_checked_at timestamptz;

create index if not exists idx_org_domains_schedule
  on public.org_domains (monitor_frequency, last_checked_at);

-- 2. Per-organization alerting channels & regression thresholds
create table if not exists public.alert_settings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations(id) on delete cascade,
  email_enabled boolean not null default true,
  alert_email text,
  webhook_url text,
  alert_on_mlkem_loss boolean not null default true,
  alert_on_score_drop boolean not null default true,
  min_score_drop integer not null default 5 check (min_score_drop >= 1 and min_score_drop <= 50),
  updated_at timestamptz not null default now()
);

-- 3. Immutable compliance audit log of PQC drift & remediation events
create table if not exists public.drift_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  domain text not null,
  previous_scan_id uuid references public.scans(id) on delete set null,
  current_scan_id uuid references public.scans(id) on delete set null,
  severity text not null check (severity in ('critical', 'warning', 'info')),
  event_type text not null,
  summary text not null,
  score_before integer,
  score_after integer,
  notified_email boolean not null default false,
  notified_webhook boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_drift_events_org_created
  on public.drift_events (org_id, created_at desc);

-- 4. Row-Level Security (RLS) with cached (select auth.uid())
alter table public.alert_settings enable row level security;
alter table public.drift_events enable row level security;

drop policy if exists "Owners manage own alert settings" on public.alert_settings;
create policy "Owners manage own alert settings"
  on public.alert_settings for all
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = alert_settings.org_id and o.owner_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.organizations o
      where o.id = alert_settings.org_id and o.owner_user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners read own drift events" on public.drift_events;
create policy "Owners read own drift events"
  on public.drift_events for select
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = drift_events.org_id and o.owner_user_id = (select auth.uid())
    )
  );
