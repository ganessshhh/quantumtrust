import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { PqcScanReport } from '@quantumtrust/pqc-scanner';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_MEMORY_CACHE = 200;
const MAX_DISK_FILES = 500;

const DATA_DIR = path.resolve(process.cwd(), '.quantumtrust-data', 'scans');

const memoryById = new Map<string, PqcScanReport>();
const latestByDomain = new Map<string, PqcScanReport>();

export function isValidReportId(id: string): boolean {
  return UUID_V4_REGEX.test(id);
}

function resolveSafeReportPath(id: string): string | null {
  if (!isValidReportId(id)) return null;
  const targetPath = path.resolve(DATA_DIR, `${id}.json`);
  const relative = path.relative(DATA_DIR, targetPath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  return targetPath;
}

export async function saveScanReport(report: PqcScanReport): Promise<void> {
  if (!isValidReportId(report.id)) {
    throw new Error('Invalid report ID format.');
  }

  // Update bounded in-memory caches
  if (memoryById.size >= MAX_MEMORY_CACHE) {
    const oldestKey = memoryById.keys().next().value;
    if (oldestKey) memoryById.delete(oldestKey);
  }
  memoryById.set(report.id, report);
  latestByDomain.set(report.domain.toLowerCase(), report);

  // Persist atomically to local JSON store (Phase 1 local dev; Supabase replaces this in Sprint 2)
  const filePath = resolveSafeReportPath(report.id);
  if (!filePath) return;

  try {
    await mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${filePath}.tmp`;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    await writeFile(tempPath, JSON.stringify(report, null, 2), { encoding: 'utf8', mode: 0o600 });
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    await rename(tempPath, filePath);
    await enforceDiskRetentionCap();
  } catch {
    // Non-fatal in read-only serverless environments; in-memory cache still holds the report
  }
}

async function enforceDiskRetentionCap(): Promise<void> {
  try {
    const entries = await readdir(DATA_DIR);
    const jsonFiles = entries.filter((f) => f.endsWith('.json'));
    if (jsonFiles.length <= MAX_DISK_FILES) return;
    // Remove excess oldest files safely
    const overflow = jsonFiles.slice(0, jsonFiles.length - MAX_DISK_FILES);
    for (const file of overflow) {
      const id = file.slice(0, -5);
      const safePath = resolveSafeReportPath(id);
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

  const filePath = resolveSafeReportPath(id);
  if (!filePath) return null;

  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path constrained by strict UUID v4 + path.relative check
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as PqcScanReport;
    if (!parsed || typeof parsed.id !== 'string' || !isValidReportId(parsed.id)) {
      return null;
    }
    memoryById.set(parsed.id, parsed);
    latestByDomain.set(parsed.domain.toLowerCase(), parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function getLatestScanForDomain(
  domain: string
): Promise<PqcScanReport | null> {
  const normalized = domain.toLowerCase();
  const cached = latestByDomain.get(normalized);
  if (cached) return cached;

  try {
    const entries = await readdir(DATA_DIR);
    let newest: PqcScanReport | null = null;
    for (const entry of entries) {
      if (!entry.endsWith('.json')) continue;
      const id = entry.slice(0, -5);
      const safePath = resolveSafeReportPath(id);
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
  const byId = new Map<string, PqcScanReport>(memoryById);

  try {
    const entries = await readdir(DATA_DIR);
    for (const entry of entries) {
      if (!entry.endsWith('.json')) continue;
      const id = entry.slice(0, -5);
      if (byId.has(id)) continue;
      const safePath = resolveSafeReportPath(id);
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
