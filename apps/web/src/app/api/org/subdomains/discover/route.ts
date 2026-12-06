import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TargetValidationError } from '@pyss/pqc-scanner';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { getPlanEntitlements } from '@/lib/plans';
import { extractClientKey, scanRateLimiter } from '@/lib/rate-limit';
import { discoverSubdomainsFromCtLogs } from '@/lib/subdomains';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DiscoverSubdomainsSchema = z
  .object({
    domain: z.string().trim().min(3).max(255),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const limit = scanRateLimiter.check(`ct:${user.id}:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many discovery requests. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = DiscoverSubdomainsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Enter a valid public domain, e.g. acme.com' },
      { status: 400 }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const entitlements = getPlanEntitlements(org.plan, user.email);
  if (!entitlements.allowSubdomainDiscovery) {
    return NextResponse.json(
      {
        error: 'Automated CT-log subdomain discovery requires Starter ($24/mo) or higher.',
        code: 'PLAN_REQUIRED',
        requiredPlan: 'starter',
      },
      { status: 403 }
    );
  }

  try {
    const { apexDomain, subdomains } = await discoverSubdomainsFromCtLogs(parsed.data.domain, 25);

    const admin = getSupabaseAdmin();
    const monitoredSet = new Set<string>();
    if (admin) {
      const { data: existing } = await admin
        .from('org_domains')
        .select('domain')
        .eq('org_id', org.id);
      for (const row of existing ?? []) {
        monitoredSet.add(String(row.domain ?? '').toLowerCase());
      }
    }

    return NextResponse.json({
      ok: true,
      apexDomain,
      candidates: subdomains.map((host) => ({
        domain: host,
        alreadyMonitored: monitoredSet.has(host),
      })),
    });
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      {
        error:
          'Public Certificate Transparency log (crt.sh) timed out or is temporarily busy. Please try again in a moment.',
      },
      { status: 503 }
    );
  }
}
