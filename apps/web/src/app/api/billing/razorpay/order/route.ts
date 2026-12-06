import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import {
  RAZORPAY_PLANS,
  createRazorpayOrder,
  getRazorpayCredentials,
} from '@/lib/razorpay';
import { extractClientKey, leadRateLimiter } from '@/lib/rate-limit';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CreateOrderSchema = z
  .object({
    plan: z.enum(['starter', 'pro', 'team', 'audit_sprint']),
    currency: z.enum(['INR', 'USD']).optional().default('INR'),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const limit = leadRateLimiter.check(`rzp-order:${user.id}:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many checkout attempts. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const creds = getRazorpayCredentials();
  if (!creds) {
    return NextResponse.json(
      {
        error: 'Online checkout is being activated. Submit an activation request below and we will enable your plan right away.',
        code: 'PAYMENTS_UNCONFIGURED',
      },
      { status: 503 }
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = CreateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid plan selection.' }, { status: 400 });
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const planConfig = RAZORPAY_PLANS[parsed.data.plan];

  try {
    const order = await createRazorpayOrder({
      planId: parsed.data.plan,
      currency: parsed.data.currency,
      orgId: org.id,
      orgSlug: org.slug,
      userId: user.id,
      userEmail: user.email,
    });

    return NextResponse.json(
      {
        ok: true,
        keyId: creds.keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        planTitle: planConfig.title,
        planDescription: planConfig.description,
        prefill: {
          name: org.name,
          email: user.email,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not initialize Razorpay checkout. Please try again.' },
      { status: 502 }
    );
  }
}
