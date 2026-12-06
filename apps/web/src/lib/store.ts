import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  AuthEdgeProbeResult,
  FrameworkAssessment,
  PqcGrade,
  PqcScanReport,
  ScanRecommendation,
  ScorePillars,
  TlsProbeResult,
} from '@pyss/pqc-scanner';
import { getSupabaseAdmin } from './supabase.ts';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_MEMORY_CACHE = 200;
const MAX_DISK_FILES = 500;

const DATA_DIR = path.resolve(process.cwd(), '.pyss-data', 'scans');
const LEADS_DIR = path.resolve(process.cwd(), '.pyss-data', 'leads');

const memoryById = new Map<string, PqcScanReport>();
const latestByDomain = new Map<string, PqcScanReport>();

export interface AuditLeadInput {
  email: string;
  companyName: string;
  domain?: string;
  targetFramework:
    | 'NIST IR 8547'
    | 'EU NIS2 / DORA'
    | 'India RBI Q-SAFE / CERT-In'
    | 'Multiple';
  notes?: string;
  scanId?: string;
}

export interface StoredAuditLead extends AuditLeadInput {
  id: string;
  createdAt: string;
}

interface SupabaseScanRow {
  id: string;
  domain: string;
  port: number;
  score: number;
  grade: PqcGrade;
  openssl_version: string | null;
  pillars: ScorePillars | null;
  tls_result: TlsProbeResult;
  auth_result: AuthEdgeProbeResult;
  reg_mapping: FrameworkAssessment[];
  recommendations: ScanRecommendation[];
  created_at: string;
}

export function isValidReportId(id: string): boolean {
  return UUID_V4_REGEX.test(id);
}

function resolveSafePath(baseDir: string, id: string): string | null {
  if (!isValidReportId(id)) return null;
  const targetPath = path.resolve(baseDir, `${id}.json`);
  const relative = path.relative(baseDir, targetPath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  return targetPath;
}

function rowToReport(row: SupabaseScanRow): PqcScanReport {
  const hasPillars =
    row.pillars &&
    typeof row.pillars === 'object' &&
    'transport' in row.pillars;
  return {
    id: row.id,
    domain: row.domain,
    port: row.port,
    scannedAt: row.created_at,
    opensslVersion: row.openssl_version ?? '3.5+',
    score: row.score,
    grade: row.grade,
    pillars: hasPillars ? row.pillars ?? undefined : undefined,
    tls: row.tls_result,
    authEdge: row.auth_result,
    frameworks: Array.isArray(row.reg_mapping) ? row.reg_mapping : [],
    recommendations: Array.isArray(row.recommendations) ? row.recommendations : [],
  };
}

function cacheInMemory(report: PqcScanReport): void {
  if (memoryById.size >= MAX_MEMORY_CACHE) {
    const oldestKey = memoryById.keys().next().value;
    if (oldestKey) memoryById.delete(oldestKey);
  }
  memoryById.set(report.id, report);
  latestByDomain.set(report.domain.toLowerCase(), report);
}

export async function saveScanReport(
  report: PqcScanReport,
  proberRegion = 'local'
): Promise<void> {
  if (!isValidReportId(report.id)) {
    throw new Error('Invalid report ID format.');
  }

  cacheInMemory(report);

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('scans').insert({
      id: report.id,
      domain: report.domain,
      port: report.port,
      score: report.score,
      grade: report.grade,
      openssl_version: report.opensslVersion,
      supports_mlkem: report.tls.supportsHybridMlKem,
      negotiated_group: report.tls.negotiatedGroup ?? null,
      tls_version: report.tls.protocol ?? null,
      edge_provider: report.authEdge.edgeProvider,
      cert_algorithm: report.tls.certificateChain[0]?.algorithm ?? null,
      cert_chain_bytes: report.tls.totalCertChainBytes,
      has_public_oidc: report.authEdge.oidcDiscovered,
      jwt_breakage_risk: report.authEdge.cookie4KbRisk,
      pillars: report.pillars ?? {},
      tls_result: report.tls,
      auth_result: report.authEdge,
      reg_mapping: report.frameworks,
      recommendations: report.recommendations,
      prober_region: proberRegion,
      created_at: report.scannedAt,
    });
    if (!error) return;
  }

  // Local JSON fallback (dev mode or read-only resilience)
  const filePath = resolveSafePath(DATA_DIR, report.id);
  if (!filePath) return;

  try {
    await mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${filePath}.tmp`;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    await writeFile(tempPath, JSON.stringify(report, null, 2), { encoding: 'utf8', mode: 0o600 });
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    await rename(tempPath, filePath);
    await enforceDiskRetentionCap(DATA_DIR);
  } catch {
    // Non-fatal in read-only serverless environments; in-memory cache still holds the report
  }
}

async function enforceDiskRetentionCap(dir: string): Promise<void> {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- dir is strictly DATA_DIR or LEADS_DIR constant
    const entries = await readdir(dir);
    const jsonFiles = entries.filter((f) => f.endsWith('.json'));
    if (jsonFiles.length <= MAX_DISK_FILES) return;
    const overflow = jsonFiles.slice(0, jsonFiles.length - MAX_DISK_FILES);
    for (const file of overflow) {
      const id = file.slice(0, -5);
      const safePath = resolveSafePath(dir, id);
      if (safePath) {
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
        await unlink(safePath).catch(() => undefined);
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}

export async function getScanReport(id: string): Promise<PqcScanReport | null> {
  if (!isValidReportId(id)) return null;

  const cached = memoryById.get(id);
  if (cached) return cached;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('scans')
      .select(
        'id,domain,port,score,grade,openssl_version,pillars,tls_result,auth_result,reg_mapping,recommendations,created_at'
      )
      .eq('id', id)
      .maybeSingle<SupabaseScanRow>();
    if (!error && data) {
      const report = rowToReport(data);
      cacheInMemory(report);
      return report;
    }
  }

  const filePath = resolveSafePath(DATA_DIR, id);
  if (!filePath) return null;

  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as PqcScanReport;
    if (!parsed || typeof parsed.id !== 'string' || !isValidReportId(parsed.id)) {
      return null;
    }
    cacheInMemory(parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function getLatestScanForDomain(
  domain: string
): Promise<PqcScanReport | null> {
  const normalized = domain.toLowerCase();

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('scans')
      .select(
        'id,domain,port,score,grade,openssl_version,pillars,tls_result,auth_result,reg_mapping,recommendations,created_at'
      )
      .eq('domain', normalized)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<SupabaseScanRow>();
    if (!error && data) {
      const report = rowToReport(data);
      cacheInMemory(report);
      return report;
    }
  }

  const cached = latestByDomain.get(normalized);
  if (cached) return cached;

  try {
    const entries = await readdir(DATA_DIR);
    let newest: PqcScanReport | null = null;
    for (const entry of entries) {
      if (!entry.endsWith('.json')) continue;
      const id = entry.slice(0, -5);
      const safePath = resolveSafePath(DATA_DIR, id);
      if (!safePath) continue;
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
      const raw = await readFile(safePath, 'utf8').catch(() => null);
      if (!raw) continue;
      const report = JSON.parse(raw) as PqcScanReport;
      if (report.domain?.toLowerCase() === normalized) {
        if (!newest || report.scannedAt > newest.scannedAt) {
          newest = report;
        }
      }
    }
    if (newest) {
      latestByDomain.set(normalized, newest);
    }
    return newest;
  } catch {
    return null;
  }
}

export async function getRecentScans(limit = 6): Promise<PqcScanReport[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('scans')
      .select(
        'id,domain,port,score,grade,openssl_version,pillars,tls_result,auth_result,reg_mapping,recommendations,created_at'
      )
      .order('created_at', { ascending: false })
      .limit(limit);
    if (!error && Array.isArray(data)) {
      return (data as SupabaseScanRow[]).map((row) => {
        const report = rowToReport(row);
        cacheInMemory(report);
        return report;
      });
    }
  }

  const byId = new Map<string, PqcScanReport>(memoryById);

  try {
    const entries = await readdir(DATA_DIR);
    for (const entry of entries) {
      if (!entry.endsWith('.json')) continue;
      const id = entry.slice(0, -5);
      if (byId.has(id)) continue;
      const safePath = resolveSafePath(DATA_DIR, id);
      if (!safePath) continue;
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
      const raw = await readFile(safePath, 'utf8').catch(() => null);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as PqcScanReport;
      if (parsed && typeof parsed.id === 'string' && isValidReportId(parsed.id)) {
        byId.set(parsed.id, parsed);
      }
    }
  } catch {
    // Ignore read errors if data dir does not exist yet
  }

  return Array.from(byId.values())
    .sort((a, b) => (b.scannedAt > a.scannedAt ? 1 : -1))
    .slice(0, limit);
}

const SANDBOX_HOST_SUFFIXES = [
  '.pages.dev',
  '.vercel.app',
  '.netlify.app',
  '.onrender.com',
  '.fly.dev',
  '.workers.dev',
  '.ngrok-free.app',
  '.ngrok.io',
  '.github.io',
  '.herokuapp.com',
  '.localtest.me',
  '.trycloudflare.com',
  '.web.app',
  '.firebaseapp.com',
];

export function isSandboxOrDisposableDomain(domain: string): boolean {
  const lower = domain.trim().toLowerCase();
  if (!lower) return true;
  return SANDBOX_HOST_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

export function filterCuratedScans(
  scans: PqcScanReport[],
  limit = 7
): PqcScanReport[] {
  const seen = new Set<string>();
  const curated: PqcScanReport[] = [];
  for (const scan of scans) {
    const key = scan.domain.trim().toLowerCase();
    if (!key || seen.has(key) || isSandboxOrDisposableDomain(key)) {
      continue;
    }
    seen.add(key);
    curated.push(scan);
    if (curated.length >= limit) break;
  }
  return curated;
}

export async function getCuratedRecentScans(limit = 7): Promise<PqcScanReport[]> {
  const pool = await getRecentScans(Math.max(limit * 6, 40));
  return filterCuratedScans(pool, limit);
}

export async function deleteScanReport(id: string): Promise<boolean> {
  if (!isValidReportId(id)) return false;

  const existing = memoryById.get(id);
  memoryById.delete(id);
  if (existing) {
    const domainKey = existing.domain.toLowerCase();
    if (latestByDomain.get(domainKey)?.id === id) {
      latestByDomain.delete(domainKey);
    }
  }

  let deleted = false;
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('scans').delete().eq('id', id);
    if (!error) deleted = true;
  }

  const filePath = resolveSafePath(DATA_DIR, id);
  if (filePath) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    await unlink(filePath)
      .then(() => {
        deleted = true;
      })
      .catch(() => undefined);
  }

  return deleted;
}

export async function saveAuditLead(
  input: AuditLeadInput
): Promise<StoredAuditLead> {
  const lead: StoredAuditLead = {
    ...input,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('rfp_leads').insert({
      id: lead.id,
      email: lead.email,
      company_name: lead.companyName,
      domain: lead.domain ?? null,
      target_framework: lead.targetFramework,
      notes: lead.notes ?? null,
      scan_id: lead.scanId && isValidReportId(lead.scanId) ? lead.scanId : null,
      created_at: lead.createdAt,
    });
    if (!error) return lead;
  }

  const filePath = resolveSafePath(LEADS_DIR, lead.id);
  if (filePath) {
    try {
      await mkdir(LEADS_DIR, { recursive: true });
      const tempPath = `${filePath}.tmp`;
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
      await writeFile(tempPath, JSON.stringify(lead, null, 2), { encoding: 'utf8', mode: 0o600 });
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
      await rename(tempPath, filePath);
      await enforceDiskRetentionCap(LEADS_DIR);
    } catch {
      // Non-fatal in read-only environments
    }
  }

  return lead;
}
