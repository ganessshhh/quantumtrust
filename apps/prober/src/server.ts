import { createHash, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  TargetValidationError,
  scanDomain,
} from '@quantumtrust/pqc-scanner';

const MAX_BODY_BYTES = 4096;
const MIN_PROD_SECRET_LENGTH = 32;

export interface ProberConfig {
  secret: string;
  region: string;
}

/**
 * Constant-time Bearer token check using SHA-256 digests so comparison
 * never leaks secret length or prefix bytes via timing side channels.
 */
export function verifyBearerSecret(
  authHeader: string | undefined,
  expectedSecret: string
): boolean {
  if (!authHeader || !expectedSecret) return false;
  if (!authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice(7).trim();
  if (!provided) return false;

  const expectedHash = createHash('sha256').update(expectedSecret, 'utf8').digest();
  const providedHash = createHash('sha256').update(provided, 'utf8').digest();
  return timingSafeEqual(expectedHash, providedHash);
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: unknown,
  closeConnection = false
): void {
  const body = JSON.stringify(payload);
  const headers: http.OutgoingHttpHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (closeConnection) {
    headers['Connection'] = 'close';
  }
  res.writeHead(statusCode, headers);
  res.end(body);
}

function readBoundedBody(
  req: http.IncomingMessage,
  maxBytes: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        req.pause();
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export function createProberServer(config: ProberConfig): http.Server {
  const server = http.createServer((req, res) => {
    void handleRequest(req, res, config);
  });

  // Slowloris & connection-exhaustion protection
  server.headersTimeout = 5_000;
  server.requestTimeout = 15_000;
  server.keepAliveTimeout = 5_000;

  return server;
}

async function handleRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  config: ProberConfig
): Promise<void> {
  const method = req.method ?? 'GET';
  const urlPath = (req.url ?? '/').split('?')[0] ?? '/';

  if (method === 'GET' && urlPath === '/health') {
    sendJson(res, 200, {
      ok: true,
      openssl: process.versions.openssl,
      region: config.region,
    });
    return;
  }

  if (method !== 'POST' || urlPath !== '/probe') {
    sendJson(res, 404, { error: 'Not found.', code: 'NOT_FOUND' });
    return;
  }

  // Authenticate caller with constant-time Bearer check
  const authHeader =
    typeof req.headers['authorization'] === 'string'
      ? req.headers['authorization']
      : undefined;
  if (!verifyBearerSecret(authHeader, config.secret)) {
    sendJson(res, 401, { error: 'Unauthorized.', code: 'UNAUTHORIZED' });
    return;
  }

  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(res, 415, {
      error: 'Content-Type must be application/json.',
      code: 'INVALID_CONTENT_TYPE',
    });
    return;
  }

  const declaredLen = Number(req.headers['content-length'] ?? '0');
  if (Number.isFinite(declaredLen) && declaredLen > MAX_BODY_BYTES) {
    sendJson(
      res,
      413,
      { error: 'Request payload too large.', code: 'PAYLOAD_TOO_LARGE' },
      true
    );
    return;
  }

  let rawBody: string;
  try {
    rawBody = await readBoundedBody(req, MAX_BODY_BYTES);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(
        res,
        413,
        { error: 'Request payload too large.', code: 'PAYLOAD_TOO_LARGE' },
        true
      );
      return;
    }
    sendJson(res, 400, { error: 'Failed to read request body.', code: 'INVALID_BODY' });
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON payload.', code: 'INVALID_JSON' });
    return;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    sendJson(res, 400, { error: 'Expected JSON object.', code: 'INVALID_INPUT' });
    return;
  }

  const record = parsed as Record<string, unknown>;
  const domain = typeof record['domain'] === 'string' ? record['domain'].trim() : '';
  const portVal = record['port'];
  const port =
    portVal === undefined ? undefined : portVal === 443 || portVal === 8443 ? portVal : -1;

  if (!domain || domain.length > 255) {
    sendJson(res, 400, { error: 'Valid domain is required.', code: 'INVALID_INPUT' });
    return;
  }
  if (port === -1) {
    sendJson(res, 400, {
      error: 'Only standard HTTPS ports (443, 8443) are permitted.',
      code: 'INVALID_PORT',
    });
    return;
  }

  try {
    const report = await scanDomain(domain, { port, timeoutMs: 6500 });
    sendJson(res, 200, { report, region: config.region });
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      const status =
        err.code === 'SSRF_BLOCKED' || err.code === 'BLOCKED_HOST' ? 403 : 400;
      sendJson(res, status, { error: err.message, code: err.code });
      return;
    }
    sendJson(res, 500, {
      error: 'Probe execution failed.',
      code: 'PROBE_FAILED',
    });
  }
}

function isDirectExecution(): boolean {
  const currentFile = fileURLToPath(import.meta.url);
  return process.argv[1] !== undefined && currentFile === process.argv[1];
}

if (isDirectExecution()) {
  const isProd = process.env['NODE_ENV'] === 'production';
  const secret = process.env['PROBER_API_SECRET'] ?? '';
  const region = process.env['PROBER_REGION'] ?? process.env['FLY_REGION'] ?? 'local';
  const port = Number(process.env['PORT'] ?? '8080');

  if (isProd && secret.length < MIN_PROD_SECRET_LENGTH) {
    console.error(
      `FATAL: PROBER_API_SECRET must be set (>= ${MIN_PROD_SECRET_LENGTH} chars) in production.`
    );
    process.exit(1);
  }
  if (!secret) {
    console.error('FATAL: PROBER_API_SECRET is required to start the prober.');
    process.exit(1);
  }

  const server = createProberServer({ secret, region });
  server.listen(port, '0.0.0.0', () => {
    console.log(
      `QuantumTrust Prober listening on :${port} (region=${region}, OpenSSL=${process.versions.openssl})`
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
