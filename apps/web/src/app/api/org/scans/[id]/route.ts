import { NextResponse } from 'next/server';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { deleteScanReport, getScanReport, isValidReportId } from '@/lib/store';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Allows an authenticated workspace owner to delete a scan report belonging to
 * a domain monitored in their organization.
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidReportId(id)) {
    return NextResponse.json({ error: 'Invalid report ID.' }, { status: 400 });
  }

  const report = await getScanReport(id);
  if (!report) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  const admin = getSupabaseAdmin();
  if (!org || !admin) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const { data: monitored } = await admin
    .from('org_domains')
    .select('id')
    .eq('org_id', org.id)
    .eq('domain', report.domain.toLowerCase())
    .maybeSingle();

  if (!monitored) {
    return NextResponse.json(
      {
        error:
          'You can only delete scan reports for domains monitored in your workspace. For other takedown requests, email support@pyss.site.',
      },
      { status: 403 }
    );
  }

  const deleted = await deleteScanReport(id);
  if (!deleted) {
    return NextResponse.json({ error: 'Could not delete scan report.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id });
}
