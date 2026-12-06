import { NextResponse } from 'next/server';
import { normalizePlanTier } from '@/lib/plans';
import {
  activateWorkspacePlan,
  downgradeWorkspaceOnRefund,
  evaluateRefundWebhook,
  recordBillingPayment,
  verifyRazorpayWebhookSignature,
  type RazorpayWebhookPayload,
} from '@/lib/razorpay';
import { isValidReportId } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  const webhookSecret = process.env['RAZORPAY_WEBHOOK_SECRET']?.trim();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: 'RAZORPAY_WEBHOOK_SECRET is not configured.', code: 'WEBHOOK_UNCONFIGURED' },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature');

  if (!verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.', code: 'UNAUTHORIZED' }, { status: 401 });
  }

  let body: RazorpayWebhookPayload;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 });
  }

  const event = body.event ?? '';

  // Handle full refunds: automatically downgrade workspace back to free and mark receipt refunded
  if (event === 'refund.processed' || event === 'payment.refunded') {
    const decision = evaluateRefundWebhook(body);
    if (!decision.shouldDowngrade) {
      return NextResponse.json({ ok: true, ignored: true, reason: decision.reason });
    }

    const validOrgId =
      decision.orgId && isValidReportId(decision.orgId) ? decision.orgId : undefined;
    const result = await downgradeWorkspaceOnRefund({
      orgId: validOrgId,
      paymentId: decision.paymentId,
      refundId: decision.refundId,
    });

    if (!result.ok) {
      return NextResponse.json({
        ok: true,
        skipped: 'No matching workspace found for refund',
      });
    }

    return NextResponse.json({
      ok: true,
      action: 'downgraded_on_refund',
      orgId: result.orgId,
      plan: 'free',
    });
  }

  if (event !== 'payment.captured' && event !== 'order.paid') {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const paymentEntity = body.payload?.payment?.entity;
  const orderEntity = body.payload?.order?.entity;
  const notes = orderEntity?.notes ?? paymentEntity?.notes ?? {};

  const orgId = notes['org_id'];
  const rawTargetTier = notes['target_tier'];
  const requestedPlan = notes['requested_plan'] ?? rawTargetTier ?? 'pro';
  const paymentRef = paymentEntity?.id ?? orderEntity?.id ?? 'razorpay_webhook';

  if (!orgId || !isValidReportId(orgId) || !rawTargetTier) {
    return NextResponse.json({ ok: true, skipped: 'Missing workspace metadata' });
  }

  const targetTier = normalizePlanTier(rawTargetTier);
  if (targetTier === 'free') {
    return NextResponse.json({ ok: true, skipped: 'Non-paid tier' });
  }

  const upgraded = await activateWorkspacePlan(orgId, targetTier, paymentRef);
  if (!upgraded) {
    return NextResponse.json({ error: 'Failed to update workspace plan.' }, { status: 500 });
  }

  if (paymentEntity?.id) {
    await recordBillingPayment({
      orgId,
      orderId: paymentEntity.order_id ?? orderEntity?.id ?? null,
      paymentId: paymentEntity.id,
      planId: requestedPlan,
      targetTier,
      amountMinor: paymentEntity.amount ?? orderEntity?.amount ?? 0,
      currency: paymentEntity.currency ?? orderEntity?.currency ?? 'INR',
    }).catch(() => false);
  }

  return NextResponse.json({ ok: true, orgId, plan: targetTier });
}
