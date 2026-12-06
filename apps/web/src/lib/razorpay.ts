import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PlanTier } from './plans.ts';
import { getSupabaseAdmin } from './supabase.ts';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';
const RAZORPAY_TIMEOUT_MS = 10_000;

export type CheckoutPlanId = 'starter' | 'pro' | 'team' | 'audit_sprint';
export type CheckoutCurrency = 'INR' | 'USD';

export interface BillingPlanConfig {
  id: CheckoutPlanId;
  targetTier: PlanTier;
  title: string;
  description: string;
  usdLabel: string;
  inrLabel: string;
  defaultAmountPaise: number;
  defaultAmountUsdCents: number;
  envOverrideKey: string;
  envUsdOverrideKey: string;
}

export const RAZORPAY_PLANS: Record<CheckoutPlanId, BillingPlanConfig> = {
  starter: {
    id: 'starter',
    targetTier: 'starter',
    title: 'Pyss Starter',
    description: '10 domains, CT-log subdomain discovery, daily/weekly cron & Email/Slack/Discord alerts',
    usdLabel: '$24 / mo',
    inrLabel: '₹1,999 / mo',
    defaultAmountPaise: 199_900, // ₹1,999.00
    defaultAmountUsdCents: 2_400, // $24.00
    envOverrideKey: 'RAZORPAY_STARTER_AMOUNT_PAISE',
    envUsdOverrideKey: 'RAZORPAY_STARTER_AMOUNT_USD_CENTS',
  },
  pro: {
    id: 'pro',
    targetTier: 'pro',
    title: 'Pyss Pro',
    description: '50 domains, CI CBOM sync, Vendor Risk tracking, PDF Audit Packs & Public Trust Center',
    usdLabel: '$99 / mo',
    inrLabel: '₹8,299 / mo',
    defaultAmountPaise: 829_900, // ₹8,299.00
    defaultAmountUsdCents: 9_900, // $99.00
    envOverrideKey: 'RAZORPAY_PRO_AMOUNT_PAISE',
    envUsdOverrideKey: 'RAZORPAY_PRO_AMOUNT_USD_CENTS',
  },
  team: {
    id: 'team',
    targetTier: 'team',
    title: 'Pyss Enterprise',
    description: '100 domains, custom-domain Trust Center, 12-month audit trail & priority review',
    usdLabel: '$349 / mo',
    inrLabel: '₹29,299 / mo',
    defaultAmountPaise: 2_929_900, // ₹29,299.00
    defaultAmountUsdCents: 34_900, // $349.00
    envOverrideKey: 'RAZORPAY_ENTERPRISE_AMOUNT_PAISE',
    envUsdOverrideKey: 'RAZORPAY_ENTERPRISE_AMOUNT_USD_CENTS',
  },
  audit_sprint: {
    id: 'audit_sprint',
    targetTier: 'pro',
    title: 'Pyss 1-Week PQC Audit Pack Sprint',
    description: 'Guided fleet audit, CI CBOM setup, Executive PDF Certificate + 30 days Pro',
    usdLabel: '$975 flat',
    inrLabel: '₹81,999 flat',
    defaultAmountPaise: 8_199_900, // ₹81,999.00
    defaultAmountUsdCents: 97_500, // $975.00
    envOverrideKey: 'RAZORPAY_SPRINT_AMOUNT_PAISE',
    envUsdOverrideKey: 'RAZORPAY_SPRINT_AMOUNT_USD_CENTS',
  },
};

export const RAZORPAY_ORDER_ID_REGEX = /^order_[A-Za-z0-9]{10,40}$/;
export const RAZORPAY_PAYMENT_ID_REGEX = /^pay_[A-Za-z0-9]{10,40}$/;
export const RAZORPAY_REFUND_ID_REGEX = /^rfnd_[A-Za-z0-9]{10,40}$/;

export function getRazorpayPlanAmount(
  planId: CheckoutPlanId,
  currency: CheckoutCurrency = 'INR'
): number {
  const cfg = RAZORPAY_PLANS[planId];
  const envKey = currency === 'USD' ? cfg.envUsdOverrideKey : cfg.envOverrideKey;
  const fallback = currency === 'USD' ? cfg.defaultAmountUsdCents : cfg.defaultAmountPaise;
  const rawOverride = process.env[envKey]?.trim();
  if (rawOverride) {
    const parsed = Number.parseInt(rawOverride, 10);
    if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 100_000_000) {
      return parsed;
    }
  }
  return fallback;
}

export function getRazorpayPlanAmountPaise(planId: CheckoutPlanId): number {
  return getRazorpayPlanAmount(planId, 'INR');
}

export function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = process.env['RAZORPAY_KEY_ID']?.trim();
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim();
  if (!keyId || !keySecret) {
    return null;
  }
  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  return getRazorpayCredentials() !== null;
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  const cleanActual = actualHex.trim().toLowerCase();
  if (cleanActual.length !== expectedHex.length || !/^[0-9a-f]+$/.test(cleanActual)) {
    return false;
  }
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(cleanActual, 'hex');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

/**
 * Verifies Razorpay Checkout payment signature: HMAC_SHA256(orderId + "|" + paymentId, keySecret).
 */
export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) {
    return false;
  }
  const expected = createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`, 'utf8')
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
}

/**
 * Verifies Razorpay Webhook x-razorpay-signature header against raw request body.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string | null,
  webhookSecret: string | undefined
): boolean {
  const secret = webhookSecret?.trim();
  if (!secret || !signature || !rawBody) {
    return false;
  }
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  return timingSafeHexEqual(expected, signature);
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
  notes?: Record<string, string>;
}

export async function createRazorpayOrder(input: {
  planId: CheckoutPlanId;
  currency?: CheckoutCurrency;
  orgId: string;
  orgSlug: string;
  userId: string;
  userEmail: string;
}): Promise<RazorpayOrderResponse> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new Error('Razorpay credentials are not configured.');
  }

  const currency: CheckoutCurrency = input.currency === 'USD' ? 'USD' : 'INR';
  const plan = RAZORPAY_PLANS[input.planId];
  const amount = getRazorpayPlanAmount(input.planId, currency);
  const receipt = `pyss_${input.planId}_${Date.now()}`.slice(0, 40);
  const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`, 'utf8').toString('base64');

  const res = await fetch(`${RAZORPAY_API_BASE}/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency,
      receipt,
      notes: {
        org_id: input.orgId,
        org_slug: input.orgSlug,
        user_id: input.userId,
        user_email: input.userEmail,
        requested_plan: input.planId,
        target_tier: plan.targetTier,
        currency,
      },
    }),
    signal: AbortSignal.timeout(RAZORPAY_TIMEOUT_MS),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Razorpay order creation failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return (await res.json()) as RazorpayOrderResponse;
}

export async function fetchRazorpayOrder(orderId: string): Promise<RazorpayOrderResponse | null> {
  if (!RAZORPAY_ORDER_ID_REGEX.test(orderId)) {
    return null;
  }
  const creds = getRazorpayCredentials();
  if (!creds) {
    return null;
  }

  const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`, 'utf8').toString('base64');
  const res = await fetch(`${RAZORPAY_API_BASE}/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Basic ${auth}`,
    },
    signal: AbortSignal.timeout(RAZORPAY_TIMEOUT_MS),
    cache: 'no-store',
  });

  if (!res.ok) {
    return null;
  }
  return (await res.json()) as RazorpayOrderResponse;
}

export async function activateWorkspacePlan(
  orgId: string,
  targetTier: PlanTier,
  paymentReference: string
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;

  const { error } = await admin
    .from('organizations')
    .update({
      plan: targetTier,
      billing_customer_id: paymentReference.slice(0, 128),
    })
    .eq('id', orgId);

  return !error;
}

export interface RecordPaymentInput {
  orgId: string;
  orderId?: string | null;
  paymentId: string;
  planId: string;
  targetTier: PlanTier;
  amountMinor: number;
  currency: string;
}

export async function recordBillingPayment(input: RecordPaymentInput): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;

  const { error } = await admin.from('billing_payments').upsert(
    {
      org_id: input.orgId,
      razorpay_order_id: input.orderId ?? null,
      razorpay_payment_id: input.paymentId.slice(0, 64),
      plan_id: input.planId.slice(0, 32),
      target_tier: input.targetTier,
      amount_minor: Math.max(0, Math.round(input.amountMinor)),
      currency: input.currency.slice(0, 8).toUpperCase(),
      status: 'paid',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'razorpay_payment_id' }
  );

  return !error;
}

export async function markBillingPaymentRefundRequested(
  orgId: string,
  paymentId: string,
  reason: string
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;

  const { error } = await admin
    .from('billing_payments')
    .update({
      status: 'refund_requested',
      refund_reason: reason.slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq('org_id', orgId)
    .eq('razorpay_payment_id', paymentId)
    .eq('status', 'paid');

  return !error;
}

export interface RefundWebhookDecision {
  shouldDowngrade: boolean;
  reason?: string;
  orgId?: string;
  paymentId?: string;
  refundId?: string;
}

export interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        notes?: Record<string, string>;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount?: number;
        currency?: string;
        notes?: Record<string, string>;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        status?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

/**
 * Evaluates Razorpay refund.processed / payment.refunded webhooks.
 * Only triggers automatic workspace downgrade on full refunds (partial refunds stay active).
 */
export function evaluateRefundWebhook(body: RazorpayWebhookPayload): RefundWebhookDecision {
  const event = body.event ?? '';
  if (event !== 'refund.processed' && event !== 'payment.refunded') {
    return { shouldDowngrade: false, reason: 'Not a refund event' };
  }

  const refundEntity = body.payload?.refund?.entity;
  const paymentEntity = body.payload?.payment?.entity;
  const paymentId = refundEntity?.payment_id ?? paymentEntity?.id;
  const refundId = refundEntity?.id;

  if (
    typeof refundEntity?.amount === 'number' &&
    typeof paymentEntity?.amount === 'number' &&
    refundEntity.amount > 0 &&
    refundEntity.amount < paymentEntity.amount
  ) {
    return {
      shouldDowngrade: false,
      reason: 'Partial refund does not auto-downgrade workspace',
      paymentId,
      refundId,
    };
  }

  const orgId =
    paymentEntity?.notes?.['org_id'] ??
    refundEntity?.notes?.['org_id'] ??
    body.payload?.order?.entity?.notes?.['org_id'];

  return {
    shouldDowngrade: true,
    orgId,
    paymentId,
    refundId,
  };
}

export async function downgradeWorkspaceOnRefund(input: {
  orgId?: string;
  paymentId?: string;
  refundId?: string;
}): Promise<{ ok: boolean; orgId: string | null }> {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, orgId: null };

  let resolvedOrgId = input.orgId ?? null;

  if (!resolvedOrgId && input.paymentId) {
    const { data: paymentRow } = await admin
      .from('billing_payments')
      .select('org_id')
      .eq('razorpay_payment_id', input.paymentId)
      .maybeSingle();
    if (paymentRow?.org_id) {
      resolvedOrgId = paymentRow.org_id as string;
    }
  }

  if (!resolvedOrgId && input.paymentId) {
    const { data: orgRow } = await admin
      .from('organizations')
      .select('id')
      .eq('billing_customer_id', input.paymentId)
      .maybeSingle();
    if (orgRow?.id) {
      resolvedOrgId = orgRow.id as string;
    }
  }

  if (!resolvedOrgId) {
    return { ok: false, orgId: null };
  }

  const { error: orgErr } = await admin
    .from('organizations')
    .update({ plan: 'free' })
    .eq('id', resolvedOrgId);

  if (orgErr) {
    return { ok: false, orgId: resolvedOrgId };
  }

  if (input.paymentId) {
    await admin
      .from('billing_payments')
      .update({
        status: 'refunded',
        razorpay_refund_id: input.refundId?.slice(0, 64) ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('razorpay_payment_id', input.paymentId);
  }

  return { ok: true, orgId: resolvedOrgId };
}
