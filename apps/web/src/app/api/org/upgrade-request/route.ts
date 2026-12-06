import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendLeadAlertEmail } from '@/lib/notify';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { extractClientKey, leadRateLimiter } from '@/lib/rate-limit';
import { saveAuditLead } from '@/lib/store';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UpgradeRequestSchema = z
  .object({
    requestedPlan: z.enum(['starter', 'pro', 'team', 'audit_sprint']),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const limit = leadRateLimiter.check(`upgrade:${user.id}:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Upgrade request already submitted. We will reach out shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = UpgradeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid upgrade request payload.' }, { status: 400 });
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  const planLabel =
    parsed.data.requestedPlan === 'starter'
      ? 'Starter ($24/mo · ₹1,999)'
      : parsed.data.requestedPlan === 'team'
        ? 'Enterprise ($349/mo)'
        : parsed.data.requestedPlan === 'audit_sprint'
          ? '1-Week PQC Audit Pack Sprint ($975 flat)'
          : 'Pro ($99/mo)';

  const lead = await saveAuditLead({
    email: user.email,
    companyName: org?.name ?? user.email,
    domain: org ? `workspace:${org.slug}` : undefined,
    targetFramework: 'Multiple',
    notes: `[UPGRADE REQUEST: ${planLabel}] ${parsed.data.notes ?? 'Requested from /dashboard.'}`.slice(
      0,
      1000
    ),
  });

  await sendLeadAlertEmail(lead, new URL(request.url).origin);

  return NextResponse.json({ ok: true, id: lead.id }, { status: 201 });
}
