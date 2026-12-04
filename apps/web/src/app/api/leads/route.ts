import { NextResponse } from 'next/server';
import { normalizeDomainInput } from '@quantumtrust/pqc-scanner';
import { LeadRequestSchema } from '@/lib/lead-schema';
import { sendLeadAlertEmail } from '@/lib/notify';
import { extractClientKey, leadRateLimiter } from '@/lib/rate-limit';
import { saveAuditLead } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_LEAD_BYTES = 8192;

export async function POST(request: Request): Promise<NextResponse> {
  const clientKey = extractClientKey(request.headers);
  const limit = leadRateLimiter.check(clientKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: 'Too many requests. Please wait a few minutes before submitting again.',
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

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return NextResponse.json(
      { error: 'Content-Type must be application/json.', code: 'INVALID_CONTENT_TYPE' },
      { status: 415 }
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

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_LEAD_BYTES) {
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

  const parsed = LeadRequestSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Please check the form fields.',
        code: 'INVALID_INPUT',
      },
      { status: 400 }
    );
  }

  // Silently accept without persisting if automated bot populated hidden honeypot
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  let normalizedDomain: string | undefined;
  if (parsed.data.domain) {
    try {
      normalizedDomain = normalizeDomainInput(parsed.data.domain).domain;
    } catch {
      normalizedDomain = undefined;
    }
  }

  try {
    const saved = await saveAuditLead({
      email: parsed.data.email.toLowerCase(),
      companyName: parsed.data.companyName,
      domain: normalizedDomain,
      targetFramework: parsed.data.targetFramework,
      notes: parsed.data.notes || undefined,
      scanId: parsed.data.scanId,
    });

    const origin = new URL(request.url).origin;
    await sendLeadAlertEmail(saved, origin);

    return NextResponse.json(
      { ok: true, id: saved.id },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      {
        error: 'Unable to submit your request right now. Please try again shortly.',
        code: 'LEAD_SAVE_FAILED',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
