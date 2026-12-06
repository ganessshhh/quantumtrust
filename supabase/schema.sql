-- Pyss Supabase Postgres Schema (Phase 1 + Phase 2 Ready)
-- Run in Supabase SQL Editor when connecting persistent storage.

create extension if not exists "pgcrypto";

-- ============================================================================
-- PHASE 1: Public PQC Endpoint Scans & Inbound Audit Pack Leads
-- ============================================================================

create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  domain text not null,
  port integer not null default 443,
  score integer not null check (score >= 0 and score <= 100),
  grade text not null, -- 'A+', 'A', 'B', 'C', 'D', 'F'
  openssl_version text,
  supports_mlkem boolean not null default false,
  negotiated_group text,
  tls_version text,
  edge_provider text, -- 'Cloudflare', 'AWS CloudFront', 'Azure Front Door', 'Fastly', null
  cert_algorithm text,
  cert_chain_bytes integer,
  has_public_oidc boolean not null default false,
  jwt_breakage_risk text not null default 'unknown', -- 'low', 'medium', 'high', 'unknown'
  pillars jsonb not null default '{}'::jsonb,
  tls_result jsonb not null default '{}'::jsonb,
  auth_result jsonb not null default '{}'::jsonb,
  reg_mapping jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  prober_region text not null default 'local',
  created_at timestamptz not null default now()
);

create index if not exists idx_scans_domain_created on public.scans (domain, created_at desc);
create index if not exists idx_scans_created on public.scans (created_at desc);

create table if not exists public.rfp_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company_name text,
  domain text,
  target_framework text, -- 'NIST IR 8547', 'EU NIS2 / DORA', 'India RBI Q-SAFE / CERT-In', 'Multiple'
  notes text,
  scan_id uuid references public.scans(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rfp_leads_created on public.rfp_leads (created_at desc);

-- ============================================================================
-- PHASE 2: Multi-Tenant SaaS Organizations, CBOM Snapshots & Hosted Trust Pages
-- ============================================================================

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_user_id uuid not null, -- references auth.users(id)
  plan text not null default 'free', -- 'free', 'rfp_pack', 'pro', 'team'
  billing_customer_id text,
  api_key_hash text, -- for GitHub Action (packages/cli) CBOM uploads
  created_at timestamptz not null default now()
);

create index if not exists idx_organizations_owner on public.organizations (owner_user_id);

create table if not exists public.org_domains (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  domain text not null,
  last_scan_id uuid references public.scans(id) on delete set null,
  monitor_frequency text not null default 'weekly', -- 'daily', 'weekly', 'manual'
  asset_type text not null default 'own' check (asset_type in ('own', 'vendor')),
  vendor_label text,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, domain)
);

create index if not exists idx_org_domains_schedule on public.org_domains (monitor_frequency, last_checked_at);
create index if not exists idx_org_domains_org_asset_type on public.org_domains (org_id, asset_type);

create table if not exists public.cbom_snapshots (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  repo_name text not null,
  commit_sha text,
  cyclonedx_cbom jsonb not null,
  schema_lint_findings jsonb not null default '[]'::jsonb,
  quantum_vulnerable_count integer not null default 0,
  quantum_safe_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_cbom_snapshots_org_created on public.cbom_snapshots (org_id, created_at desc);

create table if not exists public.trust_pages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations(id) on delete cascade,
  is_public boolean not null default false,
  custom_domain text unique,
  headline text,
  contact_email text,
  enabled_frameworks text[] not null default array['NIST IR 8547', 'EU NIS2 / DORA', 'India RBI Q-SAFE / CERT-In'],
  updated_at timestamptz not null default now()
);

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

create index if not exists idx_drift_events_org_created on public.drift_events (org_id, created_at desc);

create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  razorpay_order_id text,
  razorpay_payment_id text not null unique,
  razorpay_refund_id text,
  plan_id text not null,
  target_tier text not null,
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null default 'INR',
  status text not null default 'paid' check (status in ('paid', 'refund_requested', 'refunded', 'failed')),
  refund_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_billing_payments_org_created on public.billing_payments (org_id, created_at desc);

-- ============================================================================
-- Row-Level Security (RLS) Policies (Least Privilege + Cached auth.uid())
-- ============================================================================

alter table public.scans enable row level security;
alter table public.rfp_leads enable row level security;
alter table public.organizations enable row level security;
alter table public.org_domains enable row level security;
alter table public.cbom_snapshots enable row level security;
alter table public.trust_pages enable row level security;
alter table public.alert_settings enable row level security;
alter table public.drift_events enable row level security;
alter table public.billing_payments enable row level security;

-- Public scan reports are readable by permalink ID; writes happen only server-side via service_role.
-- rfp_leads has NO public policies: readable and writable ONLY server-side via service_role.
create policy "Public read access to scans"
  on public.scans for select
  to anon, authenticated
  using (true);

-- Organization owners can manage only their own Phase 2 records (explicit USING + WITH CHECK).
create policy "Owners manage own organization"
  on public.organizations for all
  to authenticated
  using ((select auth.uid()) = owner_user_id)
  with check ((select auth.uid()) = owner_user_id);

create policy "Owners manage own domains"
  on public.org_domains for all
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = org_domains.org_id and o.owner_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.organizations o
      where o.id = org_domains.org_id and o.owner_user_id = (select auth.uid())
    )
  );

create policy "Owners manage own cbom snapshots"
  on public.cbom_snapshots for all
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = cbom_snapshots.org_id and o.owner_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.organizations o
      where o.id = cbom_snapshots.org_id and o.owner_user_id = (select auth.uid())
    )
  );

create policy "Public read for published trust pages"
  on public.trust_pages for select
  to anon, authenticated
  using (is_public = true);

create policy "Owners manage own trust page"
  on public.trust_pages for all
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = trust_pages.org_id and o.owner_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.organizations o
      where o.id = trust_pages.org_id and o.owner_user_id = (select auth.uid())
    )
  );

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

create policy "Owners read own drift events"
  on public.drift_events for select
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = drift_events.org_id and o.owner_user_id = (select auth.uid())
    )
  );

create policy "Owners read own billing payments"
  on public.billing_payments for select
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = billing_payments.org_id and o.owner_user_id = (select auth.uid())
    )
  );
