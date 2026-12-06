-- Pyss Billing & Refund Audit Log Migration (Option A)
-- Run in Supabase SQL Editor to enable Dashboard payment receipts and refund status tracking.

create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  razorpay_order_id text,
  razorpay_payment_id text not null unique,
  razorpay_refund_id text,
  plan_id text not null, -- 'pro', 'team', 'audit_sprint'
  target_tier text not null, -- 'pro', 'team'
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null default 'INR', -- 'INR', 'USD'
  status text not null default 'paid' check (status in ('paid', 'refund_requested', 'refunded', 'failed')),
  refund_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_billing_payments_org_created
  on public.billing_payments (org_id, created_at desc);

alter table public.billing_payments enable row level security;

-- Workspace owners can view their own payment & refund receipts; all writes occur server-side via service_role.
drop policy if exists "Owners read own billing payments" on public.billing_payments;
create policy "Owners read own billing payments"
  on public.billing_payments for select
  to authenticated
  using (
    exists (
      select 1 from public.organizations o
      where o.id = billing_payments.org_id
        and o.owner_user_id = (select auth.uid())
    )
  );
