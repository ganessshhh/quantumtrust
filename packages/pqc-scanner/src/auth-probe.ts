import * as https from 'node:https';
import type { IncomingHttpHeaders } from 'node:http';
import type { AuthEdgeProbeResult, RiskLevel, ValidatedTarget } from './types.js';
import { validateTarget } from './validate-target.js';

const MAX_BODY_BYTES = 256 * 1024; // Hard 256 KB response cap against memory DoS
const USER_AGENT = 'QuantumTrust-PQC-Scanner/0.1 (+https://quantumtrust.dev)';

// ML-DSA-65 (NIST Level 3) signature = 3,309 bytes raw -> 4,412 bytes base64url.
// Typical enterprise OIDC JWT header + claims ~420 bytes -> ~4,832 bytes total.
const ML_DSA_65_SIG_B64_BYTES = 4412;
const TYPICAL_JWT_ENVELOPE_BYTES = 420;

interface SafeHttpResponse {
  statusCode: number;
  headers: IncomingHttpHeaders;
  body: string;
}

/**
 * SSRF-hardened HTTPS request pinned to the pre-validated IP address.
 * - Never follows redirects automatically
 * - Strict TLS verification (rejectUnauthorized: true)
 * - Hard response byte cap and socket timeout
 */
function safePinnedHttpsRequest(
  target: ValidatedTarget,
  requestPath: string,
  method: 'GET' | 'HEAD',
  timeoutMs: number
): Promise<SafeHttpResponse | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: SafeHttpResponse | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };

    const req = https.request(
      {
        host: target.resolvedIp,
        port: target.port,
        servername: target.domain,
        path: requestPath,
        method,
        rejectUnauthorized: true,
        headers: {
          Host: target.port === 443 ? target.domain : `${target.domain}:${target.port}`,
          'User-Agent': USER_AGENT,
          Accept: 'application/json, text/html;q=0.5, */*;q=0.1',
          Connection: 'close',
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        const headers = res.headers;

        if (method === 'HEAD') {
          res.resume();
          finish({ statusCode, headers, body: '' });
          return;
        }

        const chunks: Buffer[] = [];
        let receivedBytes = 0;

        res.on('data', (chunk: Buffer) => {
          receivedBytes += chunk.length;
          if (receivedBytes > MAX_BODY_BYTES) {
            req.destroy();
            finish({
              statusCode,
              headers,
              body: Buffer.concat(chunks).toString('utf8'),
            });
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          finish({
            statusCode,
            headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });

        res.on('error', () => finish(null));
      }
    );

    const timer = setTimeout(() => {
      req.destroy();
      finish(null);
    }, timeoutMs);

    req.on('error', () => finish(null));
    req.end();
  });
}

function getHeaderString(
  headers: IncomingHttpHeaders,
  name: string
): string | null {
  const val = headers[name.toLowerCase()];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && val[0]) return val[0];
  return null;
}

export function detectEdgeProvider(headers: IncomingHttpHeaders): string | null {
  if (headers['cf-ray'] || headers['cf-cache-status']) {
    return 'Cloudflare';
  }
  if (headers['x-amz-cf-id'] || headers['x-amz-cf-pop']) {
    return 'AWS CloudFront';
  }
  if (headers['x-azure-ref'] || headers['x-fd-healthprobe']) {
    return 'Azure Front Door';
  }
  if (headers['x-vercel-id']) {
    return 'Vercel Edge';
  }
  const xServedBy = getHeaderString(headers, 'x-served-by') ?? '';
  if (headers['fastly-restarts'] || xServedBy.toLowerCase().includes('cache-')) {
    return 'Fastly';
  }
  const server = (getHeaderString(headers, 'server') ?? '').toLowerCase();
  if (server.includes('cloudflare')) return 'Cloudflare';
  if (server.includes('akamai') || headers['x-akamai-transformed']) return 'Akamai';
  if (server === 'gws' || server === 'esf' || headers['alt-svc']?.includes('h3')) {
    if (server === 'gws' || server === 'esf' || server.includes('gfe')) {
      return 'Google Cloud / GFE';
    }
  }
  return null;
}

function safeParseJson(raw: string): Record<string, unknown> | null {
  if (!raw || raw.length > MAX_BODY_BYTES) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function extractJwksAlgorithms(jwksObj: Record<string, unknown>): string[] {
  const keys = jwksObj['keys'];
  if (!Array.isArray(keys)) return [];
  const algorithms = new Set<string>();

  for (const item of keys.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue;
    const key = item as Record<string, unknown>;
    const alg = typeof key['alg'] === 'string' ? key['alg'].trim() : '';
    const kty = typeof key['kty'] === 'string' ? key['kty'].trim() : '';
    const crv = typeof key['crv'] === 'string' ? key['crv'].trim() : '';

    if (alg) {
      algorithms.add(alg);
    } else if (kty === 'RSA') {
      algorithms.add('RS256 (inferred RSA)');
    } else if (kty === 'EC') {
      algorithms.add(crv ? `EC (${crv})` : 'EC');
    } else if (kty === 'OKP') {
      algorithms.add(crv ? `OKP (${crv})` : 'EdDSA');
    } else if (kty) {
      algorithms.add(kty);
    }
  }

  return Array.from(algorithms);
}

function isQuantumVulnerableJwtAlg(alg: string): boolean {
  const upper = alg.toUpperCase();
  if (upper.includes('ML-DSA') || upper.includes('SLH-DSA')) return false;
  return (
    upper.startsWith('RS') ||
    upper.startsWith('PS') ||
    upper.startsWith('ES') ||
    upper.includes('EDDSA') ||
    upper.includes('RSA') ||
    upper.includes('EC') ||
    upper.includes('OKP')
  );
}

export async function probeAuthEdge(
  target: ValidatedTarget,
  timeoutMs = 5000
): Promise<AuthEdgeProbeResult> {
  // 1. Probe root headers for CDN/Edge & HSTS
  let rootRes = await safePinnedHttpsRequest(target, '/', 'HEAD', timeoutMs);
  if (!rootRes || rootRes.statusCode === 405) {
    rootRes = await safePinnedHttpsRequest(target, '/', 'GET', timeoutMs);
  }

  const headers = rootRes?.headers ?? {};
  const httpStatus = rootRes?.statusCode;
  const rawLocation = getHeaderString(headers, 'location');
  const redirectLocation =
    httpStatus && httpStatus >= 300 && httpStatus < 400 && rawLocation
      ? rawLocation.slice(0, 200)
      : null;
  const edgeProvider = detectEdgeProvider(headers);
  const rawServer = getHeaderString(headers, 'server');
  const serverHeader = rawServer ? rawServer.slice(0, 120) : null;
  const hstsHeader = getHeaderString(headers, 'strict-transport-security');
  const hstsEnabled = Boolean(hstsHeader && hstsHeader.includes('max-age='));

  // 2. Probe public OpenID Connect discovery document
  let oidcDiscovered = false;
  let oidcIssuer: string | undefined;
  let jwksUri: string | undefined;

  const oidcRes = await safePinnedHttpsRequest(
    target,
    '/.well-known/openid-configuration',
    'GET',
    timeoutMs
  );

  if (oidcRes && oidcRes.statusCode >= 200 && oidcRes.statusCode < 300) {
    const oidcJson = safeParseJson(oidcRes.body);
    if (oidcJson && typeof oidcJson['issuer'] === 'string') {
      oidcDiscovered = true;
      oidcIssuer = oidcJson['issuer'].slice(0, 200);
      if (typeof oidcJson['jwks_uri'] === 'string') {
        jwksUri = oidcJson['jwks_uri'];
      }
    }
  }

  // 3. Probe JWKS endpoint (re-validating any cross-domain jwks_uri against SSRF!)
  let jwksAlgorithms: string[] = [];
  let jwksJson: Record<string, unknown> | null = null;

  if (jwksUri) {
    try {
      const parsedJwks = new URL(jwksUri);
      if (parsedJwks.protocol === 'https:') {
        const jwksTarget =
          parsedJwks.hostname.toLowerCase() === target.domain &&
          (parsedJwks.port === '' || Number(parsedJwks.port) === target.port)
            ? target
            : await validateTarget(jwksUri);
        const jwksPath = `${parsedJwks.pathname}${parsedJwks.search}` || '/.well-known/jwks.json';
        const jwksRes = await safePinnedHttpsRequest(
          jwksTarget,
          jwksPath,
          'GET',
          timeoutMs
        );
        if (jwksRes && jwksRes.statusCode >= 200 && jwksRes.statusCode < 300) {
          jwksJson = safeParseJson(jwksRes.body);
        }
      }
    } catch {
      // Ignore invalid or SSRF-blocked external jwks_uri safely
    }
  }

  if (!jwksJson) {
    const fallbackRes = await safePinnedHttpsRequest(
      target,
      '/.well-known/jwks.json',
      'GET',
      timeoutMs
    );
    if (fallbackRes && fallbackRes.statusCode >= 200 && fallbackRes.statusCode < 300) {
      jwksJson = safeParseJson(fallbackRes.body);
    }
  }

  if (jwksJson) {
    jwksAlgorithms = extractJwksAlgorithms(jwksJson);
  }

  const hasQuantumVulnerableJwtKeys = jwksAlgorithms.some(isQuantumVulnerableJwtAlg);
  const projectedMlDsa65JwtBytes =
    ML_DSA_65_SIG_B64_BYTES + TYPICAL_JWT_ENVELOPE_BYTES;

  let cookie4KbRisk: RiskLevel = 'unknown';
  let header8KbRisk: RiskLevel = 'unknown';

  if (oidcDiscovered || jwksAlgorithms.length > 0) {
    // An ML-DSA-65 JWT (~4.8 KB) always exceeds the 4,096-byte RFC 6265 cookie limit
    // and consumes >60% of Nginx/ALB's 8 KB default header buffer (risking 400/431 with cookies/claims).
    cookie4KbRisk = projectedMlDsa65JwtBytes > 4096 ? 'high' : 'medium';
    header8KbRisk =
      projectedMlDsa65JwtBytes > 7500
        ? 'high'
        : projectedMlDsa65JwtBytes > 4096
          ? 'medium'
          : 'low';
  }

  return {
    httpStatus,
    redirectLocation,
    edgeProvider,
    serverHeader,
    hstsEnabled,
    oidcDiscovered,
    oidcIssuer,
    jwksAlgorithms,
    hasQuantumVulnerableJwtKeys,
    projectedMlDsa65JwtBytes,
    cookie4KbRisk,
    header8KbRisk,
  };
}
