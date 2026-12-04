import {
  TargetValidationError,
  scanDomain,
  type PqcScanReport,
} from '@quantumtrust/pqc-scanner';

export interface ExecutedScan {
  report: PqcScanReport;
  proberRegion: string;
}

const REMOTE_TIMEOUT_MS = 12_000;

function parseAllowedProberUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    const isHttps = parsed.protocol === 'https:';
    const isLocalDev =
      process.env['NODE_ENV'] !== 'production' &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
    if (!isHttps && !isLocalDev) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Executes a PQC scan either via the configured production apps/prober worker
 * (guaranteeing OpenSSL 3.5+ X25519MLKEM768) or directly in-process in local dev.
 */
export async function executeScan(
  domain: string,
  port?: 443 | 8443
): Promise<ExecutedScan> {
  const proberUrlRaw = process.env['PROBER_API_URL']?.trim();
  const proberSecret = process.env['PROBER_API_SECRET']?.trim();

  if (!proberUrlRaw) {
    const report = await scanDomain(domain, { port, timeoutMs: 6500 });
    return { report, proberRegion: 'local' };
  }

  const baseUrl = parseAllowedProberUrl(proberUrlRaw);
  if (!baseUrl || !proberSecret) {
    throw new Error('PROBER_MISCONFIGURED');
  }

  const endpoint = new URL('/probe', baseUrl).toString();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${proberSecret}`,
    },
    body: JSON.stringify({ domain, port }),
    signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS),
    cache: 'no-store',
  });

  const payload = (await response.json().catch(() => null)) as
    | { report?: PqcScanReport; region?: string; error?: string; code?: string }
    | null;

  if (!response.ok) {
    if (
      (response.status === 400 || response.status === 403) &&
      payload?.error &&
      payload?.code
    ) {
      const code =
        payload.code === 'SSRF_BLOCKED' ||
        payload.code === 'BLOCKED_HOST' ||
        payload.code === 'INVALID_PORT' ||
        payload.code === 'DNS_FAILED'
          ? payload.code
          : 'INVALID_INPUT';
      throw new TargetValidationError(code, payload.error);
    }
    throw new Error(`REMOTE_PROBER_HTTP_${response.status}`);
  }

  if (!payload?.report || typeof payload.report.id !== 'string') {
    throw new Error('REMOTE_PROBER_INVALID_PAYLOAD');
  }

  return {
    report: payload.report,
    proberRegion: typeof payload.region === 'string' ? payload.region : 'remote',
  };
}
