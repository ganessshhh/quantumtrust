import { randomUUID } from 'node:crypto';
import { probeAuthEdge } from './auth-probe.js';
import { evaluateScan } from './scoring.js';
import { probeTls } from './tls-probe.js';
import type { PqcScanReport, ScanOptions } from './types.js';
import { validateTarget } from './validate-target.js';

export * from './types.js';
export {
  TargetValidationError,
  isBlockedIp,
  isBlockedIpv4,
  isBlockedIpv6,
  normalizeDomainInput,
  validateTarget,
} from './validate-target.js';
export { detectEdgeProvider } from './auth-probe.js';
export { evaluateScan, scoreToGrade } from './scoring.js';

export async function scanDomain(
  rawDomain: string,
  options: ScanOptions = {}
): Promise<PqcScanReport> {
  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? 6000, 1500), 15_000);
  const target = await validateTarget(rawDomain, options.port);

  const [tls, authEdge] = await Promise.all([
    probeTls(target, timeoutMs),
    probeAuthEdge(target, Math.min(timeoutMs, 5000)),
  ]);

  const { score, grade, pillars, frameworks, recommendations } = evaluateScan(
    tls,
    authEdge
  );

  return {
    id: randomUUID(),
    domain: target.domain,
    port: target.port,
    scannedAt: new Date().toISOString(),
    opensslVersion: process.versions.openssl,
    score,
    grade,
    pillars,
    tls,
    authEdge,
    frameworks,
    recommendations,
  };
}
