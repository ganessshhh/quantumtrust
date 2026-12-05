import { NextResponse } from 'next/server';
import { isDomainDueForMonitor } from '@/lib/drift';
import { runMonitoredDomainScan, verifyCronAuthorization } from '@/lib/monitor-runner';
import { getPlanEntitlements } from '@/lib/plans';
import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_DOMAINS_PER_RUN = 15;
const CONCURRENCY = 3;

interface CandidateDomainRow {
  id: string;
  org_id: string;
  domain: string;
  last_scan_id: string | null;
  monitor_frequency: string;
  last_checked_at: string | null;
}

export async function GET(request: Request): Promise<NextResponse> {
  const cronSecret = process.env['CRON_SECRET']?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: 'CRON_SECRET is not configured on this deployment.', code: 'CRON_UNCONFIGURED' },
      { status: 503 }
    );
  }

  if (!verifyCronAuthorization(request.headers.get('authorization'), cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized.', code: 'UNAUTHORIZED' }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: 'Database not configured.', code: 'DB_UNAVAILABLE' },
      { status: 503 }
    );
  }

  // Load scheduled domains oldest-checked first (NULLs first)
  let rows: CandidateDomainRow[] = [];
  const withChecked = await admin
    .from('org_domains')
    .select('id,org_id,domain,last_scan_id,monitor_frequency,last_checked_at')
    .in('monitor_frequency', ['daily', 'weekly'])
    .order('last_checked_at', { ascending: true, nullsFirst: true })
    .limit(100);

  if (!withChecked.error && withChecked.data) {
    rows = withChecked.data as CandidateDomainRow[];
  } else {
    const legacy = await admin
      .from('org_domains')
      .select('id,org_id,domain,last_scan_id,monitor_frequency,created_at')
      .in('monitor_frequency', ['daily', 'weekly'])
      .order('created_at', { ascending: true })
      .limit(100);
    rows = (legacy.data ?? []).map((r) => ({
      id: r.id as string,
      org_id: r.org_id as string,
      domain: r.domain as string,
      last_scan_id: (r.last_scan_id as string | null) ?? null,
      monitor_frequency: r.monitor_frequency as string,
      last_checked_at: null,
    }));
  }

  // Load organization names, plans & trust contact emails in batch
  const orgIds = Array.from(new Set(rows.map((r) => r.org_id)));
  const [orgsRes, trustRes] = await Promise.all([
    admin.from('organizations').select('id,name,plan').in('id', orgIds),
    admin.from('trust_pages').select('org_id,contact_email').in('org_id', orgIds),
  ]);

  const orgNameMap = new Map<string, string>();
  const eligibleOrgIds = new Set<string>();
  for (const o of orgsRes.data ?? []) {
    const id = o.id as string;
    orgNameMap.set(id, o.name as string);
    const entitlements = getPlanEntitlements((o.plan as string | null) ?? 'free');
    if (entitlements.allowScheduledMonitoring) {
      eligibleOrgIds.add(id);
    }
  }
  const orgEmailMap = new Map<string, string | null>();
  for (const t of trustRes.data ?? []) {
    orgEmailMap.set(t.org_id as string, (t.contact_email as string | null) ?? null);
  }

  const nowMs = Date.now();
  const due = rows
    .filter(
      (row) =>
        eligibleOrgIds.has(row.org_id) &&
        isDomainDueForMonitor(row.monitor_frequency, row.last_checked_at, nowMs)
    )
    .slice(0, MAX_DOMAINS_PER_RUN);

  if (due.length === 0) {
    return NextResponse.json({
      ok: true,
      checked: 0,
      driftsDetected: 0,
      alertsSent: 0,
      errors: 0,
    });
  }

  const origin = new URL(request.url).origin;
  let checked = 0;
  let driftsDetected = 0;
  let alertsSent = 0;
  let errors = 0;

  // Bounded concurrency queue
  let cursor = 0;
  async function worker() {
    while (cursor < due.length) {
      const idx = cursor++;
      const row = due.at(idx);
      if (!row) continue;

      try {
        const result = await runMonitoredDomainScan({
          orgId: row.org_id,
          organizationName: orgNameMap.get(row.org_id) ?? 'QuantumTrust Workspace',
          fallbackAlertEmail: orgEmailMap.get(row.org_id) ?? null,
          domainRowId: row.id,
          domain: row.domain,
          previousScanId: row.last_scan_id,
          requestOrigin: origin,
        });
        checked += 1;
        driftsDetected += result.drifts.length;
        if (result.notifiedEmail || result.notifiedWebhook) {
          alertsSent += 1;
        }
      } catch {
        errors += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, () => worker()));

  return NextResponse.json({
    ok: true,
    checked,
    driftsDetected,
    alertsSent,
    errors,
  });
}
