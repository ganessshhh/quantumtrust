import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { PqcScanReport } from '@quantumtrust/pqc-scanner';
import { getScanReport, isValidReportId } from './store.ts';
import { getSupabaseAdmin } from './supabase.ts';

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  ownerUserId: string;
  plan: string;
  hasApiKey: boolean;
  createdAt: string;
}

export interface OrgDomainRecord {
  id: string;
  orgId: string;
  domain: string;
  lastScanId: string | null;
  monitorFrequency: string;
  createdAt: string;
  latestScan: PqcScanReport | null;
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
  domains: OrgDomainRecord[];
  cbomSnapshots: CbomSnapshotRecord[];
  trustPage: TrustPageRecord;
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
    .select('id,name,slug,owner_user_id,plan,api_key_hash,created_at')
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
    .select('id,name,slug,owner_user_id,plan,api_key_hash,created_at')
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
    hasApiKey: false,
    createdAt: created.created_at as string,
  };
}

export async function getDashboardWorkspace(
  userId: string,
  email: string
): Promise<DashboardWorkspaceData | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const organization = await getOrCreateOrganizationForUser(userId, email);
  if (!organization) return null;

  const [domainsRes, cbomsRes, trustRes] = await Promise.all([
    admin
      .from('org_domains')
      .select('id,org_id,domain,last_scan_id,monitor_frequency,created_at')
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false }),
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
  ]);

  const rawDomains = domainsRes.data ?? [];
  const domains: OrgDomainRecord[] = await Promise.all(
    rawDomains.map(async (row) => {
      const scanId = (row.last_scan_id as string | null) ?? null;
      const latestScan = scanId && isValidReportId(scanId) ? await getScanReport(scanId) : null;
      return {
        id: row.id as string,
        orgId: row.org_id as string,
        domain: row.domain as string,
        lastScanId: scanId,
        monitorFrequency: row.monitor_frequency as string,
        createdAt: row.created_at as string,
        latestScan,
      };
    })
  );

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

  return { organization, domains, cbomSnapshots, trustPage };
}

export async function rotateOrgApiKey(
  userId: string,
  email: string
): Promise<string | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const org = await getOrCreateOrganizationForUser(userId, email);
  if (!org) return null;

  const rawKey = `qt_live_${randomBytes(24).toString('hex')}`;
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
  if (!rawKey.startsWith('qt_live_') || rawKey.length < 32) return null;

  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const keyHash = hashApiKey(rawKey);
  const { data, error } = await admin
    .from('organizations')
    .select('id,name,slug,owner_user_id,plan,api_key_hash,created_at')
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
        createdAt: row.created_at as string,
        latestScan,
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
