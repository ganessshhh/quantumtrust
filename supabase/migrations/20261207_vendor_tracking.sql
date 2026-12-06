-- Pyss Third-Party Vendor Risk Tagging Migration
-- Run in Supabase SQL Editor to separate your own infrastructure from external vendors (payment gateways, IdPs, cloud APIs).

alter table public.org_domains
  add column if not exists asset_type text not null default 'own'
    check (asset_type in ('own', 'vendor'));

alter table public.org_domains
  add column if not exists vendor_label text;

create index if not exists idx_org_domains_org_asset_type
  on public.org_domains (org_id, asset_type);
