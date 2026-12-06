import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendLeadAlertEmail } from '@/lib/notify';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { normalizePlanTier } from '@/lib/plans';
import {
  RAZORPAY_ORDER_ID_REGEX,
  RAZORPAY_PAYMENT_ID_REGEX,
  activateWorkspacePlan,
  fetchRazorpayOrder,
  getRazorpayCredentials,
  recordBillingPayment,
  verifyRazorpayPaymentSignature,
} from '@/lib/razorpay';
import { saveAuditLead } from '@/lib/store';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VerifyPaymentSchema = z
  .object({
    razorpay_order_id: z.string().trim().regex(RAZORPAY_ORDER_ID_REGEX),
    razorpay_payment_id: z.string().trim().regex(RAZORPAY_PAYMENT_ID_REGEX),
    razorpay_signature: z.string().trim().min(32).max(128),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const creds = getRazorpayCredentials();
  if (!creds) {
    return NextResponse.json({ error: 'Payments not configured.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = VerifyPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payment verification payload.' }, { status: 400 });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  // 1. Constant-time HMAC-SHA256 signature verification
  const sigValid = verifyRazorpayPaymentSignature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    creds.keySecret
  );
  if (!sigValid) {
    return NextResponse.json(
      { error: 'Payment signature verification failed.', code: 'INVALID_SIGNATURE' },
      { status: 400 }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  // 2. Fetch canonical order directly from Razorpay to verify ownership & target plan
  const order = await fetchRazorpayOrder(razorpay_order_id);
  if (!order || order.notes?.['org_id'] !== org.id) {
    return NextResponse.json(
      { error: 'Order does not match your workspace.', code: 'ORDER_MISMATCH' },
      { status: 403 }
    );
  }

  const targetTier = normalizePlanTier(order.notes?.['target_tier'] ?? 'pro');
  const requestedPlan = order.notes?.['requested_plan'] ?? targetTier;

  const activated = await activateWorkspacePlan(org.id, targetTier, razorpay_payment_id);
  if (!activated) {
    return NextResponse.json(
      { error: 'Payment verified, but workspace upgrade failed. Please contact support.' },
      { status: 500 }
    );
  }

  // Record payment receipt (graceful no-op if billing_payments migration hasn't run yet)
  await recordBillingPayment({
    orgId: org.id,
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    planId: requestedPlan,
    targetTier,
    amountMinor: order.amount ?? 0,
    currency: order.currency ?? 'INR',
  }).catch(() => false);

  // 3. Log & notify founder via Resend
  const lead = await saveAuditLead({
    email: user.email,
    companyName: org.name,
    domain: `workspace:${org.slug}`,
    targetFramework: 'Multiple',
    notes: `[PAID via Razorpay] Plan: ${requestedPlan} -> ${targetTier} | Payment ID: ${razorpay_payment_id} | Order ID: ${razorpay_order_id}`,
  });
  await sendLeadAlertEmail(lead, new URL(request.url).origin).catch(() => undefined);

  return NextResponse.json({
    ok: true,
    plan: targetTier,
    paymentId: razorpay_payment_id,
  });
}
