import type { Metadata } from 'next';
import { PricingClient } from '@/components/PricingClient';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { resolveEffectivePlan, type PlanTier } from '@/lib/plans';
import { isRazorpayConfigured } from '@/lib/razorpay';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Compare Plans — Pyss',
  description:
    'Compare Pyss Free, Pro ($99/mo), Enterprise ($349/mo), and 1-Week Audit Pack Sprint ($975). Instant checkout with UPI, Google Pay, Cards, and Net Banking.',
};

export default async function PricingPage() {
  const user = await getAuthenticatedUser();
  let currentTier: PlanTier | null = null;

  if (user && user.email) {
    const org = await getOrCreateOrganizationForUser(user.id, user.email);
    if (org) {
      currentTier = resolveEffectivePlan(org.plan, user.email);
    }
  }

  return (
    <PricingClient
      isSignedIn={Boolean(user)}
      currentTier={currentTier}
      razorpayEnabled={isRazorpayConfigured()}
    />
  );
}
