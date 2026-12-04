import { NextResponse } from 'next/server';
import { getScanReport, isValidReportId } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;

  if (!isValidReportId(id)) {
    return NextResponse.json(
      { error: 'Invalid report ID format.', code: 'INVALID_ID' },
      { status: 400 }
    );
  }

  const report = await getScanReport(id);
  if (!report) {
    return NextResponse.json(
      { error: 'Scan report not found.', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }

  return NextResponse.json(report, {
    status: 200,
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
