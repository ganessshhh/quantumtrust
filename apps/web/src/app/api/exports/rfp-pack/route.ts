import { NextResponse } from 'next/server';
import {
  buildCycloneDxFromScans,
  buildExecutiveSummaryMarkdown,
  buildRfpQuestionnaireCsv,
} from '@/lib/exports';
import { getDashboardWorkspace, getPublicTrustPageData } from '@/lib/org-store';
import { buildExecutivePdfReport } from '@/lib/pdf-report';
import { getPlanEntitlements } from '@/lib/plans';
import { getScanReport, isValidReportId } from '@/lib/store';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';
import type { PqcScanReport } from '@quantumtrust/pqc-scanner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;

function safeFilenameBase(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'quantumtrust'
  );
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const scanId = url.searchParams.get('scanId')?.trim();
  const trustSlug = url.searchParams.get('trustSlug')?.trim().toLowerCase();
  const scope = url.searchParams.get('scope')?.trim().toLowerCase();
  const format = (url.searchParams.get('format') ?? 'cbom').trim().toLowerCase();

  if (format !== 'cbom' && format !== 'csv' && format !== 'md' && format !== 'pdf') {
    return NextResponse.json(
      { error: 'Supported formats: cbom, csv, md, pdf.', code: 'INVALID_FORMAT' },
      { status: 400 }
    );
  }

  let subjectName = '';
  let reports: PqcScanReport[] = [];
  let verificationPath = '';

  if (scope === 'org') {
    const user = await getAuthenticatedUser();
    if (!user || !user.email) {
      return NextResponse.json({ error: 'Unauthorized.', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const workspace = await getDashboardWorkspace(user.id, user.email);
    if (!workspace) {
      return NextResponse.json({ error: 'Workspace not found.', code: 'NOT_FOUND' }, { status: 404 });
    }
    const entitlements = getPlanEntitlements(workspace.organization.plan, user.email);
    if (format === 'pdf' && !entitlements.allowPdfAuditPack) {
      return NextResponse.json(
        {
          error: 'Boardroom Executive PDF Audit Packs require the Pro plan.',
          code: 'PLAN_REQUIRED',
          requiredPlan: 'pro',
        },
        { status: 403 }
      );
    }
    subjectName = workspace.organization.name;
    verificationPath = workspace.trustPage.isPublic
      ? `/trust/${workspace.organization.slug}`
      : '/dashboard';
    reports = workspace.domains
      .map((d) => d.latestScan)
      .filter((s): s is PqcScanReport => s !== null);
  } else if (scanId) {
    if (!isValidReportId(scanId)) {
      return NextResponse.json(
        { error: 'Invalid scanId format.', code: 'INVALID_ID' },
        { status: 400 }
      );
    }
    const report = await getScanReport(scanId);
    if (!report) {
      return NextResponse.json(
        { error: 'Scan report not found.', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }
    subjectName = report.domain;
    verificationPath = `/report/${report.id}`;
    reports = [report];
  } else if (trustSlug) {
    if (!SLUG_REGEX.test(trustSlug)) {
      return NextResponse.json(
        { error: 'Invalid trust page slug.', code: 'INVALID_SLUG' },
        { status: 400 }
      );
    }
    const trustData = await getPublicTrustPageData(trustSlug);
    if (!trustData) {
      return NextResponse.json(
        { error: 'Public trust page not found.', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }
    subjectName = trustData.organization.name;
    verificationPath = `/trust/${trustData.organization.slug}`;
    reports = trustData.domains
      .map((d) => d.latestScan)
      .filter((s): s is PqcScanReport => s !== null);
  } else {
    return NextResponse.json(
      { error: 'Provide scanId, trustSlug, or scope=org.', code: 'MISSING_PARAM' },
      { status: 400 }
    );
  }

  const baseName = safeFilenameBase(subjectName);
  const appBaseUrl = process.env['NEXT_PUBLIC_APP_URL']?.trim() || url.origin;

  if (format === 'pdf') {
    const pdfBytes = await buildExecutivePdfReport({
      subjectName,
      reports,
      appBaseUrl,
      verificationUrl: `${appBaseUrl.replace(/\/+$/, '')}${verificationPath}`,
    });
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${baseName}-pqc-audit-pack.pdf"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'cbom') {
    const cbom = buildCycloneDxFromScans(subjectName, reports);
    return new NextResponse(`${JSON.stringify(cbom, null, 2)}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.cyclonedx+json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${baseName}-cbom-1.6.json"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'csv') {
    const csv = buildRfpQuestionnaireCsv(subjectName, reports, appBaseUrl);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${baseName}-rfp-pqc-answers.csv"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  const md = buildExecutiveSummaryMarkdown(subjectName, reports, appBaseUrl);
  return new NextResponse(md, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${baseName}-pqc-executive-report.md"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  });
}
