import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TargetValidationError } from '@quantumtrust/pqc-scanner';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { executeScan } from '@/lib/prober-client';
import { extractClientKey, scanRateLimiter } from '@/lib/rate-limit';
import { isValidReportId, saveScanReport } from '@/lib/store';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RescanSchema = z.object({ id: z.string().trim().min(1) }).strict();

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const limit = scanRateLimiter.check(`rescan:${user.id}:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit reached. Please wait a minute before rescanning.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = RescanSchema.safeParse(body);
  if (!parsed.success || !isValidReportId(parsed.data.id)) {
    return NextResponse.json({ error: 'Invalid domain ID.' }, { status: 400 });
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const { data: row } = await admin
    .from('org_domains')
    .select('id,domain')
    .eq('id', parsed.data.id)
    .eq('org_id', org.id)
    .maybeSingle();

  if (!row || typeof row.domain !== 'string') {
    return NextResponse.json({ error: 'Monitored domain not found.' }, { status: 404 });
  }

  try {
    const { report, proberRegion } = await executeScan(row.domain);
    await saveScanReport(report, proberRegion);

    await admin
      .from('org_domains')
      .update({ last_scan_id: report.id })
      .eq('id', row.id)
      .eq('org_id', org.id);

    return NextResponse.json({ ok: true, report });
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Rescan failed.' }, { status: 500 });
  }
}
