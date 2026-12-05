import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TargetValidationError, normalizeDomainInput } from '@quantumtrust/pqc-scanner';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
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

  let normalized: string;
  try {
    normalized = normalizeDomainInput(parsed.data.domain).domain;
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Invalid domain.' }, { status: 400 });
  }

  try {
    const { report, proberRegion } = await executeScan(normalized);
    await saveScanReport(report, proberRegion);

    const checkedAt = new Date().toISOString();
    let upsertResult = await admin
      .from('org_domains')
      .upsert(
        {
          org_id: org.id,
          domain: report.domain,
          last_scan_id: report.id,
          monitor_frequency: parsed.data.monitorFrequency ?? 'weekly',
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
            monitor_frequency: parsed.data.monitorFrequency ?? 'weekly',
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
