import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { PqcScanReport } from '@pyss/pqc-scanner';
import { getPlanEntitlements, type PlanEntitlements } from './plans.ts';
import { getScanReport, isValidReportId } from './store.ts';
import { getSupabaseAdmin } from './supabase.ts';

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  ownerUserId: string;
  plan: string;
  billingCustomerId: string | null;
  hasApiKey: boolean;
  createdAt: string;
}

export interface BillingPaymentRecord {
  id: string;
  orgId: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string;
  razorpayRefundId: string | null;
  planId: string;
  targetTier: string;
  amountMinor: number;
  currency: string;
  status: 'paid' | 'refund_requested' | 'refunded' | 'failed';
  refundReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DomainHistoryPoint {
  scanId: string;
  score: number;
  grade: string;
  supportsMlKem: boolean;
  createdAt: string;
}

export interface OrgDomainRecord {
  id: string;
  orgId: string;
  domain: string;
  lastScanId: string | null;
  monitorFrequency: string;
  assetType: 'own' | 'vendor';
  vendorLabel: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  latestScan: PqcScanReport | null;
  scoreHistory: DomainHistoryPoint[];
}

export interface AlertSettingsRecord {
  emailEnabled: boolean;
  alertEmail: string | null;
  webhookUrl: string | null;
  alertOnMlKemLoss: boolean;
  alertOnScoreDrop: boolean;
  minScoreDrop: number;
  updatedAt: string | null;
}

export interface DriftEventRecord {
  id: string;
  orgId: string;
  domain: string;
  previousScanId: string | null;
  currentScanId: string | null;
  severity: 'critical' | 'warning' | 'info';
  eventType: string;
  summary: string;
  scoreBefore: number | null;
  scoreAfter: number | null;
  notifiedEmail: boolean;
  notifiedWebhook: boolean;
  createdAt: string;
}

export interface CbomSnapshotRecord {
  id: string;
  orgId: string;
  repoName: string;
  commitSha: string | null;
  quantumVulnerableCount: number;
  quantumSafeCount: number;
  schemaLintFindings: Array<{
    id: string;
    severity: string;
    category: string;
    file: string;
    line: number;
    title: string;
    remediation: string;
  }>;
  createdAt: string;
}

export interface TrustPageRecord {
  id: string;
  orgId: string;
  isPublic: boolean;
  headline: string | null;
  contactEmail: string | null;
  enabledFrameworks: string[];
  updatedAt: string;
}

export interface DashboardWorkspaceData {
  organization: OrganizationRecord;
  entitlements: PlanEntitlements;
  domains: OrgDomainRecord[];
  cbomSnapshots: CbomSnapshotRecord[];
  trustPage: TrustPageRecord;
  alertSettings: AlertSettingsRecord;
  driftEvents: DriftEventRecord[];
  monitoringSchemaReady: boolean;
  billingPayments: BillingPaymentRecord[];
  billingSchemaReady: boolean;
}

export interface PublicTrustPageData {
  organization: Pick<OrganizationRecord, 'id' | 'name' | 'slug'>;
  trustPage: TrustPageRecord;
  domains: OrgDomainRecord[];
  latestCbom: CbomSnapshotRecord | null;
}

export const ORG_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/;

export function hashApiKey(rawKey: string): string {
  return createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

export function verifyApiKeyHash(rawKey: string, storedHexHash: string): boolean {
  if (!rawKey || !storedHexHash || storedHexHash.length !== 64) return false;
  const computed = createHash('sha256').update(rawKey, 'utf8').digest();
  let stored: Buffer;
  try {
    stored = Buffer.from(storedHexHash, 'hex');
  } catch {
    return false;
  }
  if (stored.length !== computed.length) return false;
  return timingSafeEqual(computed, stored);
}

function defaultSlugFromEmail(email: string): string {
  const local = (email.split('@')[0] ?? 'org')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const suffix = randomBytes(2).toString('hex');
  const base = local.length >= 2 ? local : 'org';
  return `${base}-${suffix}`;
}

function defaultOrgNameFromEmail(email: string): string {
  const domainPart = email.split('@')[1]?.split('.')[0];
  if (
    domainPart &&
    !['gmail', 'yahoo', 'outlook', 'hotmail', 'icloud', 'proton'].includes(
      domainPart.toLowerCase()
    )
  ) {
    return `${domainPart.charAt(0).toUpperCase()}${domainPart.slice(1)}`;
  }
  const local = email.split('@')[0] ?? 'Workspace';
  return `${local}'s Workspace`;
}

export async function getOrCreateOrganizationForUser(
  userId: string,
  email: string
): Promise<OrganizationRecord | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const { data: existing } = await admin
    .from('organizations')
    .select('id,name,slug,owner_user_id,plan,billing_customer_id,api_key_hash,created_at')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing) {
    return {
      id: existing.id as string,
      name: existing.name as string,
      slug: existing.slug as string,
      ownerUserId: existing.owner_user_id as string,
      plan: existing.plan as string,
      billingCustomerId: (existing.billing_customer_id as string | null) ?? null,
      hasApiKey: Boolean(existing.api_key_hash),
      createdAt: existing.created_at as string,
    };
  }

  const name = defaultOrgNameFromEmail(email);
  const slug = defaultSlugFromEmail(email);

  const { data: created, error } = await admin
    .from('organizations')
    .insert({
      name,
      slug,
      owner_user_id: userId,
      plan: 'free',
    })
    .select('id,name,slug,owner_user_id,plan,billing_customer_id,api_key_hash,created_at')
    .single();

  if (error || !created) return null;

  await admin.from('trust_pages').insert({
    org_id: created.id,
    is_public: false,
    headline: `${name} — Post-Quantum Cryptography Readiness`,
    contact_email: email,
  });

  return {
    id: created.id as string,
    name: created.name as string,
    slug: created.slug as string,
    ownerUserId: created.owner_user_id as string,
    plan: created.plan as string,
    billingCustomerId: (created.billing_customer_id as string | null) ?? null,
    hasApiKey: false,
    createdAt: created.created_at as string,
  };
}

export function defaultAlertSettings(fallbackEmail: string | null): AlertSettingsRecord {
  return {
    emailEnabled: true,
    alertEmail: fallbackEmail,
    webhookUrl: null,
    alertOnMlKemLoss: true,
    alertOnScoreDrop: true,
    minScoreDrop: 5,
    updatedAt: null,
  };
}

export async function getAlertSettingsForOrg(
  orgId: string,
  fallbackEmail: string | null = null
): Promise<{ settings: AlertSettingsRecord; schemaReady: boolean }> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return { settings: defaultAlertSettings(fallbackEmail), schemaReady: false };
  }

  const { data, error } = await admin
    .from('alert_settings')
    .select(
      'email_enabled,alert_email,webhook_url,alert_on_mlkem_loss,alert_on_score_drop,min_score_drop,updated_at'
    )
    .eq('org_id', orgId)
    .maybeSingle();

  if (error) {
    return { settings: defaultAlertSettings(fallbackEmail), schemaReady: false };
  }

  if (!data) {
    return { settings: defaultAlertSettings(fallbackEmail), schemaReady: true };
  }

  return {
    schemaReady: true,
    settings: {
      emailEnabled: Boolean(data.email_enabled),
      alertEmail: (data.alert_email as string | null) ?? fallbackEmail,
      webhookUrl: (data.webhook_url as string | null) ?? null,
      alertOnMlKemLoss: Boolean(data.alert_on_mlkem_loss),
      alertOnScoreDrop: Boolean(data.alert_on_score_drop),
      minScoreDrop: Number(data.min_score_drop ?? 5),
      updatedAt: (data.updated_at as string | null) ?? null,
    },
  };
}

async function fetchDomainScoreHistory(domain: string): Promise<DomainHistoryPoint[]> {
  const admin = getSupabaseAdmin();
  if (!admin) return [];

  const { data, error } = await admin
    .from('scans')
    .select('id,score,grade,supports_mlkem,created_at')
    .eq('domain', domain)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error || !data) return [];

  // Reverse into chronological order (oldest -> newest) for sparkline plotting
  return data
    .map((row) => ({
      scanId: row.id as string,
      score: Number(row.score ?? 0),
      grade: row.grade as string,
      supportsMlKem: Boolean(row.supports_mlkem),
      createdAt: row.created_at as string,
    }))
    .reverse();
}

export async function getDashboardWorkspace(
  userId: string,
  email: string
): Promise<DashboardWorkspaceData | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const organization = await getOrCreateOrganizationForUser(userId, email);
  if (!organization) return null;

  // Query org_domains with asset_type/vendor_label/last_checked_at, gracefully falling back on older schemas
  let rawDomains: Array<Record<string, unknown>> = [];
  const domainsFull = await admin
    .from('org_domains')
    .select(
      'id,org_id,domain,last_scan_id,monitor_frequency,asset_type,vendor_label,last_checked_at,created_at'
    )
    .eq('org_id', organization.id)
    .order('created_at', { ascending: false });

  if (!domainsFull.error && domainsFull.data) {
    rawDomains = domainsFull.data as Array<Record<string, unknown>>;
  } else {
    const domainsWithChecked = await admin
      .from('org_domains')
      .select('id,org_id,domain,last_scan_id,monitor_frequency,last_checked_at,created_at')
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false });

    if (!domainsWithChecked.error && domainsWithChecked.data) {
      rawDomains = domainsWithChecked.data as Array<Record<string, unknown>>;
    } else {
      const domainsLegacy = await admin
        .from('org_domains')
        .select('id,org_id,domain,last_scan_id,monitor_frequency,created_at')
        .eq('org_id', organization.id)
        .order('created_at', { ascending: false });
      rawDomains = (domainsLegacy.data ?? []) as Array<Record<string, unknown>>;
    }
  }

  const [cbomsRes, trustRes, alertResult, driftRes, billingRes] = await Promise.all([
    admin
      .from('cbom_snapshots')
      .select(
        'id,org_id,repo_name,commit_sha,quantum_vulnerable_count,quantum_safe_count,schema_lint_findings,created_at'
      )
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false })
      .limit(10),
    admin
      .from('trust_pages')
      .select('id,org_id,is_public,headline,contact_email,enabled_frameworks,updated_at')
      .eq('org_id', organization.id)
      .maybeSingle(),
    getAlertSettingsForOrg(organization.id, email),
    admin
      .from('drift_events')
      .select(
        'id,org_id,domain,previous_scan_id,current_scan_id,severity,event_type,summary,score_before,score_after,notified_email,notified_webhook,created_at'
      )
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false })
      .limit(25),
    admin
      .from('billing_payments')
      .select(
        'id,org_id,razorpay_order_id,razorpay_payment_id,razorpay_refund_id,plan_id,target_tier,amount_minor,currency,status,refund_reason,created_at,updated_at'
      )
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const domains: OrgDomainRecord[] = await Promise.all(
    rawDomains.map(async (row) => {
      const scanId = (row.last_scan_id as string | null) ?? null;
      const domainName = row.domain as string;
      const [latestScan, scoreHistory] = await Promise.all([
        scanId && isValidReportId(scanId) ? getScanReport(scanId) : Promise.resolve(null),
        fetchDomainScoreHistory(domainName),
      ]);
      return {
        id: row.id as string,
        orgId: row.org_id as string,
        domain: domainName,
        lastScanId: scanId,
        monitorFrequency: row.monitor_frequency as string,
        assetType: row.asset_type === 'vendor' ? 'vendor' : 'own',
        vendorLabel: (row.vendor_label as string | null) ?? null,
        lastCheckedAt:
          (row.last_checked_at as string | null) ?? latestScan?.scannedAt ?? null,
        createdAt: row.created_at as string,
        latestScan,
        scoreHistory,
      };
    })
  );

  const driftEvents: DriftEventRecord[] =
    !driftRes.error && driftRes.data
      ? driftRes.data.map((row) => ({
          id: row.id as string,
          orgId: row.org_id as string,
          domain: row.domain as string,
          previousScanId: (row.previous_scan_id as string | null) ?? null,
          currentScanId: (row.current_scan_id as string | null) ?? null,
          severity:
            row.severity === 'critical' || row.severity === 'warning' ? row.severity : 'info',
          eventType: row.event_type as string,
          summary: row.summary as string,
          scoreBefore: typeof row.score_before === 'number' ? row.score_before : null,
          scoreAfter: typeof row.score_after === 'number' ? row.score_after : null,
          notifiedEmail: Boolean(row.notified_email),
          notifiedWebhook: Boolean(row.notified_webhook),
          createdAt: row.created_at as string,
        }))
      : [];

  const monitoringSchemaReady = alertResult.schemaReady && !driftRes.error;
  const billingSchemaReady = !billingRes.error;
  const billingPayments: BillingPaymentRecord[] =
    !billingRes.error && billingRes.data
      ? billingRes.data.map((row) => {
          const rawStatus = row.status as string;
          const status: BillingPaymentRecord['status'] =
            rawStatus === 'refund_requested' ||
            rawStatus === 'refunded' ||
            rawStatus === 'failed'
              ? rawStatus
              : 'paid';
          return {
            id: row.id as string,
            orgId: row.org_id as string,
            razorpayOrderId: (row.razorpay_order_id as string | null) ?? null,
            razorpayPaymentId: row.razorpay_payment_id as string,
            razorpayRefundId: (row.razorpay_refund_id as string | null) ?? null,
            planId: row.plan_id as string,
            targetTier: row.target_tier as string,
            amountMinor: Number(row.amount_minor ?? 0),
            currency: (row.currency as string) || 'INR',
            status,
            refundReason: (row.refund_reason as string | null) ?? null,
            createdAt: row.created_at as string,
            updatedAt: row.updated_at as string,
          };
        })
      : [];

  const cbomSnapshots: CbomSnapshotRecord[] = (cbomsRes.data ?? []).map((row) => ({
    id: row.id as string,
    orgId: row.org_id as string,
    repoName: row.repo_name as string,
    commitSha: (row.commit_sha as string | null) ?? null,
    quantumVulnerableCount: Number(row.quantum_vulnerable_count ?? 0),
    quantumSafeCount: Number(row.quantum_safe_count ?? 0),
    schemaLintFindings: Array.isArray(row.schema_lint_findings)
      ? (row.schema_lint_findings as CbomSnapshotRecord['schemaLintFindings'])
      : [],
    createdAt: row.created_at as string,
  }));

  let trustRow = trustRes.data;
  if (!trustRow) {
    const inserted = await admin
      .from('trust_pages')
      .insert({
        org_id: organization.id,
        is_public: false,
        headline: `${organization.name} — Post-Quantum Cryptography Readiness`,
        contact_email: email,
      })
      .select('id,org_id,is_public,headline,contact_email,enabled_frameworks,updated_at')
      .single();
    trustRow = inserted.data;
  }

  const trustPage: TrustPageRecord = trustRow
    ? {
        id: trustRow.id as string,
        orgId: trustRow.org_id as string,
        isPublic: Boolean(trustRow.is_public),
        headline: (trustRow.headline as string | null) ?? null,
        contactEmail: (trustRow.contact_email as string | null) ?? null,
        enabledFrameworks: Array.isArray(trustRow.enabled_frameworks)
          ? (trustRow.enabled_frameworks as string[])
          : ['NIST IR 8547', 'EU NIS2 / DORA', 'India RBI Q-SAFE / CERT-In'],
        updatedAt: trustRow.updated_at as string,
      }
    : {
        id: '',
        orgId: organization.id,
        isPublic: false,
        headline: `${organization.name} — Post-Quantum Cryptography Readiness`,
        contactEmail: email,
        enabledFrameworks: ['NIST IR 8547', 'EU NIS2 / DORA', 'India RBI Q-SAFE / CERT-In'],
        updatedAt: new Date().toISOString(),
      };

  return {
    organization,
    entitlements: getPlanEntitlements(organization.plan, email),
    domains,
    cbomSnapshots,
    trustPage,
    alertSettings: alertResult.settings,
    driftEvents,
    monitoringSchemaReady,
    billingPayments,
    billingSchemaReady,
  };
}

export async function rotateOrgApiKey(
  userId: string,
  email: string
): Promise<string | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const org = await getOrCreateOrganizationForUser(userId, email);
  if (!org) return null;

  const rawKey = `pyss_live_${randomBytes(24).toString('hex')}`;
  const keyHash = hashApiKey(rawKey);

  const { error } = await admin
    .from('organizations')
    .update({ api_key_hash: keyHash })
    .eq('id', org.id)
    .eq('owner_user_id', userId);

  if (error) return null;
  return rawKey;
}

export async function authenticateCliApiKey(
  authHeader: string | null
): Promise<OrganizationRecord | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawKey = authHeader.slice(7).trim();
  const hasValidPrefix =
    rawKey.startsWith('pyss_live_') || rawKey.startsWith('qt_live_');
  if (!hasValidPrefix || rawKey.length < 32) return null;

  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const keyHash = hashApiKey(rawKey);
  const { data, error } = await admin
    .from('organizations')
    .select('id,name,slug,owner_user_id,plan,billing_customer_id,api_key_hash,created_at')
    .eq('api_key_hash', keyHash)
    .maybeSingle();

  if (error || !data || typeof data.api_key_hash !== 'string') return null;
  if (!verifyApiKeyHash(rawKey, data.api_key_hash)) return null;

  return {
    id: data.id as string,
    name: data.name as string,
    slug: data.slug as string,
    ownerUserId: data.owner_user_id as string,
    plan: data.plan as string,
    billingCustomerId: (data.billing_customer_id as string | null) ?? null,
    hasApiKey: true,
    createdAt: data.created_at as string,
  };
}

export async function getPublicTrustPageData(
  slug: string
): Promise<PublicTrustPageData | null> {
  if (!ORG_SLUG_REGEX.test(slug)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const { data: org } = await admin
    .from('organizations')
    .select('id,name,slug')
    .eq('slug', slug)
    .maybeSingle();

  if (!org) return null;

  const { data: trust } = await admin
    .from('trust_pages')
    .select('id,org_id,is_public,headline,contact_email,enabled_frameworks,updated_at')
    .eq('org_id', org.id)
    .eq('is_public', true)
    .maybeSingle();

  if (!trust) return null;

  const [domainsRes, cbomRes] = await Promise.all([
    admin
      .from('org_domains')
      .select('id,org_id,domain,last_scan_id,monitor_frequency,created_at')
      .eq('org_id', org.id)
      .order('domain', { ascending: true }),
    admin
      .from('cbom_snapshots')
      .select(
        'id,org_id,repo_name,commit_sha,quantum_vulnerable_count,quantum_safe_count,schema_lint_findings,created_at'
      )
      .eq('org_id', org.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const domains: OrgDomainRecord[] = await Promise.all(
    (domainsRes.data ?? []).map(async (row) => {
      const scanId = (row.last_scan_id as string | null) ?? null;
      const latestScan = scanId && isValidReportId(scanId) ? await getScanReport(scanId) : null;
      return {
        id: row.id as string,
        orgId: row.org_id as string,
        domain: row.domain as string,
        lastScanId: scanId,
        monitorFrequency: row.monitor_frequency as string,
        assetType: 'own',
        vendorLabel: null,
        lastCheckedAt: latestScan?.scannedAt ?? null,
        createdAt: row.created_at as string,
        latestScan,
        scoreHistory: [],
      };
    })
  );

  const cbomRow = cbomRes.data;
  const latestCbom: CbomSnapshotRecord | null = cbomRow
    ? {
        id: cbomRow.id as string,
        orgId: cbomRow.org_id as string,
        repoName: cbomRow.repo_name as string,
        commitSha: (cbomRow.commit_sha as string | null) ?? null,
        quantumVulnerableCount: Number(cbomRow.quantum_vulnerable_count ?? 0),
        quantumSafeCount: Number(cbomRow.quantum_safe_count ?? 0),
        schemaLintFindings: Array.isArray(cbomRow.schema_lint_findings)
          ? (cbomRow.schema_lint_findings as CbomSnapshotRecord['schemaLintFindings'])
          : [],
        createdAt: cbomRow.created_at as string,
      }
    : null;

  return {
    organization: {
      id: org.id as string,
      name: org.name as string,
      slug: org.slug as string,
    },
    trustPage: {
      id: trust.id as string,
      orgId: trust.org_id as string,
      isPublic: true,
      headline: (trust.headline as string | null) ?? null,
      contactEmail: (trust.contact_email as string | null) ?? null,
      enabledFrameworks: Array.isArray(trust.enabled_frameworks)
        ? (trust.enabled_frameworks as string[])
        : ['NIST IR 8547', 'EU NIS2 / DORA', 'India RBI Q-SAFE / CERT-In'],
      updatedAt: trust.updated_at as string,
    },
    domains,
    latestCbom,
  };
}
