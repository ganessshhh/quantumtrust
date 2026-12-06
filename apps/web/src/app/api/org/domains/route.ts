import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TargetValidationError, normalizeDomainInput } from '@pyss/pqc-scanner';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { getPlanEntitlements } from '@/lib/plans';
import { executeScan } from '@/lib/prober-client';
import { extractClientKey, scanRateLimiter } from '@/lib/rate-limit';
import { isValidReportId, saveScanReport } from '@/lib/store';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AddDomainSchema = z
  .object({
    domain: z.string().trim().min(1).max(255),
    monitorFrequency: z.enum(['daily', 'weekly', 'manual']).optional(),
    assetType: z.enum(['own', 'vendor']).optional().default('own'),
    vendorLabel: z.string().trim().max(80).optional(),
  })
  .strict();

const DeleteDomainSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

const UpdateDomainSchema = z
  .object({
    id: z.string().trim().min(1),
    monitorFrequency: z.enum(['daily', 'weekly', 'manual']),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const limit = scanRateLimiter.check(`org:${user.id}:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit reached. Please wait a minute before adding more domains.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = AddDomainSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid domain payload.' },
      { status: 400 }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const entitlements = getPlanEntitlements(org.plan, user.email);

  let normalized: string;
  try {
    normalized = normalizeDomainInput(parsed.data.domain).domain;
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Invalid domain.' }, { status: 400 });
  }

  // Enforce plan domain cap (allow re-adding/updating an already tracked domain)
  const { data: existingDomains } = await admin
    .from('org_domains')
    .select('domain')
    .eq('org_id', org.id);

  const trackedSet = new Set(
    (existingDomains ?? []).map((row) => String(row.domain ?? '').toLowerCase())
  );
  if (!trackedSet.has(normalized.toLowerCase()) && trackedSet.size >= entitlements.maxDomains) {
    return NextResponse.json(
      {
        error: `Your ${entitlements.label} plan includes up to ${entitlements.maxDomains} monitored domains. Upgrade to Starter (10 domains) or Pro (50 domains) for more.`,
        code: 'PLAN_LIMIT_REACHED',
        requiredPlan: entitlements.tier === 'free' ? 'starter' : 'pro',
      },
      { status: 403 }
    );
  }

  if (parsed.data.assetType === 'vendor' && !entitlements.allowVendorTracking) {
    return NextResponse.json(
      {
        error: 'Third-party vendor risk tracking requires the Pro plan ($99/mo).',
        code: 'PLAN_REQUIRED',
        requiredPlan: 'pro',
      },
      { status: 403 }
    );
  }

  const requestedFreq = parsed.data.monitorFrequency ?? (entitlements.allowScheduledMonitoring ? 'weekly' : 'manual');
  if (
    !entitlements.allowScheduledMonitoring &&
    (requestedFreq === 'daily' || requestedFreq === 'weekly')
  ) {
    return NextResponse.json(
      {
        error: 'Automated daily and weekly monitoring requires Starter ($24/mo) or higher. Select Manual or upgrade.',
        code: 'PLAN_REQUIRED',
        requiredPlan: 'starter',
      },
      { status: 403 }
    );
  }

  try {
    const { report, proberRegion } = await executeScan(normalized);
    await saveScanReport(report, proberRegion);

    const checkedAt = new Date().toISOString();
    const assetType = parsed.data.assetType === 'vendor' ? 'vendor' : 'own';
    const vendorLabel =
      assetType === 'vendor' ? (parsed.data.vendorLabel?.trim() || null) : null;

    let upsertResult = await admin
      .from('org_domains')
      .upsert(
        {
          org_id: org.id,
          domain: report.domain,
          last_scan_id: report.id,
          monitor_frequency: requestedFreq,
          asset_type: assetType,
          vendor_label: vendorLabel,
          last_checked_at: checkedAt,
        },
        { onConflict: 'org_id,domain' }
      )
      .select('id,domain,last_scan_id,monitor_frequency,created_at')
      .single();

    if (upsertResult.error) {
      upsertResult = await admin
        .from('org_domains')
        .upsert(
          {
            org_id: org.id,
            domain: report.domain,
            last_scan_id: report.id,
            monitor_frequency: requestedFreq,
            last_checked_at: checkedAt,
          },
          { onConflict: 'org_id,domain' }
        )
        .select('id,domain,last_scan_id,monitor_frequency,created_at')
        .single();
    }

    if (upsertResult.error) {
      upsertResult = await admin
        .from('org_domains')
        .upsert(
          {
            org_id: org.id,
            domain: report.domain,
            last_scan_id: report.id,
            monitor_frequency: requestedFreq,
          },
          { onConflict: 'org_id,domain' }
        )
        .select('id,domain,last_scan_id,monitor_frequency,created_at')
        .single();
    }

    if (upsertResult.error || !upsertResult.data) {
      return NextResponse.json({ error: 'Failed to save domain.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, domain: upsertResult.data, report }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      const status = err.code === 'SSRF_BLOCKED' || err.code === 'BLOCKED_HOST' ? 403 : 400;
      return NextResponse.json({ error: err.message }, { status });
    }
    return NextResponse.json({ error: 'Failed to scan domain.' }, { status: 500 });
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = DeleteDomainSchema.safeParse(body);
  if (!parsed.success || !isValidReportId(parsed.data.id)) {
    return NextResponse.json({ error: 'Invalid domain ID.' }, { status: 400 });
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  // Ownership enforced: delete only rows matching org_id owned by user.id
  const { error } = await admin
    .from('org_domains')
    .delete()
    .eq('id', parsed.data.id)
    .eq('org_id', org.id);

  if (error) {
    return NextResponse.json({ error: 'Failed to remove domain.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = UpdateDomainSchema.safeParse(body);
  if (!parsed.success || !isValidReportId(parsed.data.id)) {
    return NextResponse.json({ error: 'Invalid schedule update payload.' }, { status: 400 });
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const entitlements = getPlanEntitlements(org.plan, user.email);
  if (
    !entitlements.allowScheduledMonitoring &&
    parsed.data.monitorFrequency !== 'manual'
  ) {
    return NextResponse.json(
      {
        error: 'Automated daily and weekly scheduling requires the Pro plan.',
        code: 'PLAN_REQUIRED',
        requiredPlan: 'pro',
      },
      { status: 403 }
    );
  }

  const { error } = await admin
    .from('org_domains')
    .update({ monitor_frequency: parsed.data.monitorFrequency })
    .eq('id', parsed.data.id)
    .eq('org_id', org.id);

  if (error) {
    return NextResponse.json({ error: 'Failed to update monitoring schedule.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, monitorFrequency: parsed.data.monitorFrequency });
}
