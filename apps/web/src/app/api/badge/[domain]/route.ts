import { NextResponse } from 'next/server';
import { normalizeDomainInput } from '@quantumtrust/pqc-scanner';
import { getLatestScanForDomain } from '@/lib/store';
import { renderPqcBadgeSvg } from '@/lib/svg-badge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ domain: string }> }
): Promise<NextResponse> {
  const { domain: rawDomain } = await context.params;

  let domain: string;
  try {
    domain = normalizeDomainInput(decodeURIComponent(rawDomain)).domain;
  } catch {
    const svg = renderPqcBadgeSvg('PQC Readiness', 'Invalid Domain', null);
    return new NextResponse(svg, {
      status: 400,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        'Cache-Control': 'no-store',
      },
    });
  }

  const report = await getLatestScanForDomain(domain);
  const svg = report
    ? renderPqcBadgeSvg('PQC Readiness', `${report.grade} (${report.score}/100)`, report.grade)
    : renderPqcBadgeSvg('PQC Readiness', 'Not Scanned', null);

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'Cache-Control': 'public, max-age=300',
    },
  });
}
