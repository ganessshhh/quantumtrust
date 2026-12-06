import { normalizeDomainInput } from '@pyss/pqc-scanner';

const CRT_SH_TIMEOUT_MS = 6_500;
const CRT_SH_MAX_BYTES = 2 * 1024 * 1024; // 2 MB cap against giant CT responses
const MAX_SUBDOMAIN_CANDIDATES = 25;

export interface CrtShEntry {
  name_value?: string;
  common_name?: string;
}

/**
 * Pure deterministic parser for Certificate Transparency log rows.
 * Strips wildcards, splits multi-line SAN entries, enforces strict suffix match against
 * the requested apex domain, validates hostname syntax, deduplicates, and caps output.
 */
export function extractApexSubdomains(
  entries: CrtShEntry[],
  rawApexDomain: string,
  maxResults = MAX_SUBDOMAIN_CANDIDATES
): string[] {
  const apex = normalizeDomainInput(rawApexDomain).domain.toLowerCase();
  const discovered = new Set<string>();

  for (const row of entries) {
    const rawNames = [row.name_value ?? '', row.common_name ?? '']
      .join('\n')
      .split(/\r?\n/);

    for (const rawName of rawNames) {
      const cleaned = rawName.trim().toLowerCase().replace(/^\*\./, '').replace(/\.$/, '');
      if (!cleaned) continue;
      if (cleaned !== apex && !cleaned.endsWith(`.${apex}`)) continue;
      if (cleaned.includes('*') || cleaned.includes(' ')) continue;

      try {
        const normalized = normalizeDomainInput(cleaned).domain.toLowerCase();
        if (normalized === apex || normalized.endsWith(`.${apex}`)) {
          discovered.add(normalized);
        }
      } catch {
        // Ignore malformed CT log names
      }
    }
  }

  return Array.from(discovered)
    .sort((a, b) => {
      if (a === apex) return -1;
      if (b === apex) return 1;
      return a.localeCompare(b);
    })
    .slice(0, maxResults);
}

/**
 * Queries public Certificate Transparency logs (crt.sh) for subdomains of a validated apex domain.
 * Strictly bounded by timeout and response byte cap.
 */
export async function discoverSubdomainsFromCtLogs(
  rawApexDomain: string,
  maxResults = MAX_SUBDOMAIN_CANDIDATES
): Promise<{ apexDomain: string; subdomains: string[] }> {
  const apexDomain = normalizeDomainInput(rawApexDomain).domain.toLowerCase();
  const url = `https://crt.sh/?q=%25.${encodeURIComponent(apexDomain)}&output=json`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Pyss-CT-Discovery/0.1 (+https://www.pyss.site)',
    },
    signal: AbortSignal.timeout(CRT_SH_TIMEOUT_MS),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`CT log provider returned HTTP ${res.status}`);
  }

  const reader = res.body?.getReader();
  let rawText = '';
  if (reader) {
    const decoder = new TextDecoder('utf-8');
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > CRT_SH_MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        break;
      }
      rawText += decoder.decode(value, { stream: true });
    }
    rawText += decoder.decode();
  } else {
    rawText = (await res.text()).slice(0, CRT_SH_MAX_BYTES);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // Handle truncated JSON safely if we hit the 2 MB cap on huge enterprise domains
    const lastBracket = rawText.lastIndexOf('}');
    if (lastBracket > 0) {
      try {
        parsed = JSON.parse(`${rawText.slice(0, lastBracket + 1)}]`);
      } catch {
        parsed = [];
      }
    } else {
      parsed = [];
    }
  }

  const entries = Array.isArray(parsed) ? (parsed as CrtShEntry[]) : [];
  const subdomains = extractApexSubdomains(entries, apexDomain, maxResults);

  return { apexDomain, subdomains };
}
