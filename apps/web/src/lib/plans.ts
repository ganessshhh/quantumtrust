export type PlanTier = 'free' | 'pro' | 'team';

export interface PlanEntitlements {
  tier: PlanTier;
  label: string;
  priceMonthlyUsd: number;
  priceLabel: string;
  maxDomains: number;
  allowScheduledMonitoring: boolean;
  allowWebhookAlerts: boolean;
  allowPublicTrustPage: boolean;
  allowPdfAuditPack: boolean;
}

export const PLAN_ENTITLEMENTS: Record<PlanTier, PlanEntitlements> = {
  free: {
    tier: 'free',
    label: 'Free',
    priceMonthlyUsd: 0,
    priceLabel: '$0 / mo',
    maxDomains: 2,
    allowScheduledMonitoring: false,
    allowWebhookAlerts: false,
    allowPublicTrustPage: false,
    allowPdfAuditPack: false,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    priceMonthlyUsd: 199,
    priceLabel: '$199 / mo',
    maxDomains: 25,
    allowScheduledMonitoring: true,
    allowWebhookAlerts: true,
    allowPublicTrustPage: true,
    allowPdfAuditPack: true,
  },
  team: {
    tier: 'team',
    label: 'Enterprise',
    priceMonthlyUsd: 699,
    priceLabel: '$699 / mo',
    maxDomains: 100,
    allowScheduledMonitoring: true,
    allowWebhookAlerts: true,
    allowPublicTrustPage: true,
    allowPdfAuditPack: true,
  },
};

export function normalizePlanTier(rawPlan: string | null | undefined): PlanTier {
  const normalized = (rawPlan ?? 'free').trim().toLowerCase();
  if (normalized === 'team' || normalized === 'enterprise') {
    return 'team';
  }
  if (normalized === 'pro' || normalized === 'rfp_pack') {
    return 'pro';
  }
  return 'free';
}

export function resolveEffectivePlan(
  rawPlan: string | null | undefined,
  userEmail?: string | null
): PlanTier {
  const baseTier = normalizePlanTier(rawPlan);
  if (baseTier === 'team') {
    return 'team';
  }

  const overrides = process.env['PLAN_OVERRIDE_EMAILS']?.trim();
  if (overrides && userEmail) {
    const target = userEmail.trim().toLowerCase();
    const list = overrides
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    if (list.includes(target)) {
      return 'team';
    }
  }

  return baseTier;
}

export function getPlanEntitlements(
  rawPlan: string | null | undefined,
  userEmail?: string | null
): PlanEntitlements {
  const tier = resolveEffectivePlan(rawPlan, userEmail);
  return PLAN_ENTITLEMENTS[tier];
}
