import { NextResponse } from 'next/server';
import { z } from 'zod';
import { TargetValidationError } from '@quantumtrust/pqc-scanner';
import { executeScan } from '@/lib/prober-client';
import { extractClientKey, scanRateLimiter } from '@/lib/rate-limit';
import { saveScanReport } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_REQUEST_BYTES = 4096;

const ScanRequestSchema = z
  .object({
    domain: z.string().trim().min(1, 'Domain is required.').max(255, 'Domain is too long.'),
    port: z.union([z.literal(443), z.literal(8443)]).optional(),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Rate limiting per client IP
  const clientKey = extractClientKey(request.headers);
  const limit = scanRateLimiter.check(clientKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: 'Too many scan requests. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  // 2. Content-Type & body size guard
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return NextResponse.json(
      { error: 'Content-Type must be application/json.', code: 'INVALID_CONTENT_TYPE' },
      { status: 415 }
    );
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: 'Request payload too large.', code: 'PAYLOAD_TOO_LARGE' },
      { status: 413 }
    );
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: 'Failed to read request body.', code: 'INVALID_BODY' },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: 'Request payload too large.', code: 'PAYLOAD_TOO_LARGE' },
      { status: 413 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload.', code: 'INVALID_JSON' },
      { status: 400 }
    );
  }

  const parsed = ScanRequestSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid scan request.',
        code: 'INVALID_INPUT',
      },
      { status: 400 }
    );
  }

  // 3. Execute hardened live PQC scan (via remote apps/prober in prod, or in-process locally)
  try {
    const { report, proberRegion } = await executeScan(
      parsed.data.domain,
      parsed.data.port
    );

    await saveScanReport(report, proberRegion);

    return NextResponse.json(
      { id: report.id, report },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
          'X-RateLimit-Remaining': String(limit.remaining),
        },
      }
    );
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      const status =
        err.code === 'SSRF_BLOCKED' || err.code === 'BLOCKED_HOST' ? 403 : 400;
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        error: 'Unable to complete the scan right now. Please try again.',
        code: 'SCAN_FAILED',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
