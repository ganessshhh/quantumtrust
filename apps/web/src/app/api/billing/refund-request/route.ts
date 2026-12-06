import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendRefundRequestEmails } from '@/lib/notify';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import {
  RAZORPAY_PAYMENT_ID_REGEX,
  markBillingPaymentRefundRequested,
} from '@/lib/razorpay';
import { saveAuditLead } from '@/lib/store';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RefundRequestSchema = z
  .object({
    paymentId: z.string().trim().regex(RAZORPAY_PAYMENT_ID_REGEX).optional(),
    reason: z.string().trim().min(3, 'Please share a brief reason for your refund request.').max(500),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = RefundRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid refund request payload.' },
      { status: 400 }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const resolvedPaymentId = parsed.data.paymentId ?? org.billingCustomerId;
  if (!resolvedPaymentId) {
    return NextResponse.json(
      { error: 'No paid Razorpay payment reference was found for this workspace.' },
      { status: 400 }
    );
  }

  await markBillingPaymentRefundRequested(org.id, resolvedPaymentId, parsed.data.reason).catch(
    () => false
  );

  const record = await saveAuditLead({
    email: user.email,
    companyName: org.name,
    domain: `refund:${org.slug}`,
    targetFramework: 'Multiple',
    notes: `[REFUND REQUEST] Plan: ${org.plan} | Payment ID: ${resolvedPaymentId} | Reason: ${parsed.data.reason}`,
  });

  await sendRefundRequestEmails({
    requestId: record.id,
    orgName: org.name,
    orgSlug: org.slug,
    userEmail: user.email,
    plan: org.plan,
    paymentId: resolvedPaymentId,
    reason: parsed.data.reason,
  });

  return NextResponse.json({
    ok: true,
    requestId: record.id,
    paymentId: resolvedPaymentId,
  });
}
