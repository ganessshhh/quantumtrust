import { NextResponse } from 'next/server';
import { normalizePlanTier } from '@/lib/plans';
import { activateWorkspacePlan, verifyRazorpayWebhookSignature } from '@/lib/razorpay';
import { isValidReportId } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        status?: string;
        notes?: Record<string, string>;
      };
    };
    order?: {
      entity?: {
        id?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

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
  if (event !== 'payment.captured' && event !== 'order.paid') {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const paymentEntity = body.payload?.payment?.entity;
  const orderEntity = body.payload?.order?.entity;
  const notes = orderEntity?.notes ?? paymentEntity?.notes ?? {};

  const orgId = notes['org_id'];
  const rawTargetTier = notes['target_tier'];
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

  return NextResponse.json({ ok: true, orgId, plan: targetTier });
}
