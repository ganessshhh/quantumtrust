import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticateCliApiKey } from '@/lib/org-store';
import { extractClientKey, scanRateLimiter } from '@/lib/rate-limit';
import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_CLI_BODY_BYTES = 512 * 1024; // 512 KB cap for sanitized CBOM JSON

const SchemaLintItemSchema = z
  .object({
    id: z.string().max(200),
    severity: z.enum(['critical', 'warning']),
    category: z.string().max(64),
    file: z.string().max(300),
    line: z.number().int().min(1).max(1_000_000),
    title: z.string().max(250),
    detail: z.string().max(600).optional(),
    remediation: z.string().max(600),
  })
  .strict();

const CliUploadSchema = z
  .object({
    repoName: z.string().trim().min(1).max(200),
    commitSha: z.string().trim().max(64).optional(),
    cyclonedxCbom: z
      .object({
        bomFormat: z.literal('CycloneDX'),
        specVersion: z.literal('1.6'),
        serialNumber: z.string().max(120).optional(),
        version: z.number().int().min(1).max(1000).optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
        components: z.array(z.record(z.string(), z.unknown())).max(1000),
      })
      .strict(),
    schemaLintFindings: z.array(SchemaLintItemSchema).max(500).default([]),
    quantumVulnerableCount: z.number().int().min(0).max(10_000),
    quantumSafeCount: z.number().int().min(0).max(10_000),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  const limit = scanRateLimiter.check(`cli:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded.', code: 'RATE_LIMITED' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const org = await authenticateCliApiKey(request.headers.get('authorization'));
  if (!org) {
    return NextResponse.json(
      { error: 'Invalid or missing QuantumTrust API key.', code: 'UNAUTHORIZED' },
      { status: 401 }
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
    return NextResponse.json({ error: 'Failed to read body.' }, { status: 400 });
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_CLI_BODY_BYTES) {
    return NextResponse.json(
      { error: 'CBOM payload exceeds 512 KB limit.', code: 'PAYLOAD_TOO_LARGE' },
      { status: 413 }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = CliUploadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid CBOM snapshot payload.',
        code: 'INVALID_INPUT',
      },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
  }

  const { data, error } = await admin
    .from('cbom_snapshots')
    .insert({
      org_id: org.id,
      repo_name: parsed.data.repoName,
      commit_sha: parsed.data.commitSha ?? null,
      cyclonedx_cbom: parsed.data.cyclonedxCbom,
      schema_lint_findings: parsed.data.schemaLintFindings,
      quantum_vulnerable_count: parsed.data.quantumVulnerableCount,
      quantum_safe_count: parsed.data.quantumSafeCount,
    })
    .select('id')
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: 'Failed to store CBOM snapshot.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { ok: true, id: data.id },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
