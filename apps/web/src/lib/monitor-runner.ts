import { createHash, timingSafeEqual } from 'node:crypto';
import type { PqcScanReport } from '@quantumtrust/pqc-scanner';
import { dispatchDriftNotifications } from './alerts.ts';
import {
  detectScanDrift,
  filterAlertableDrifts,
  type DetectedDrift,
} from './drift.ts';
import { getAlertSettingsForOrg } from './org-store.ts';
import { executeScan } from './prober-client.ts';
import { getScanReport, isValidReportId, saveScanReport } from './store.ts';
import { getSupabaseAdmin } from './supabase.ts';

export interface MonitoredScanInput {
  orgId: string;
  organizationName: string;
  fallbackAlertEmail?: string | null;
  domainRowId: string;
  domain: string;
  previousScanId: string | null;
  requestOrigin?: string;
}

export interface MonitoredScanResult {
  report: PqcScanReport;
  drifts: DetectedDrift[];
  notifiedEmail: boolean;
  notifiedWebhook: boolean;
}

/**
 * Constant-time Bearer token check for scheduled Vercel Cron invocations.
 */
export function verifyCronAuthorization(
  authHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  const secret = expectedSecret?.trim();
  if (!secret || !authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return false;
  }
  const actualHash = createHash('sha256').update(token, 'utf8').digest();
  const expectedHash = createHash('sha256').update(secret, 'utf8').digest();
  return timingSafeEqual(actualHash, expectedHash);
}

/**
 * Executes a scan for a monitored domain, persists it, detects PQC drift against the
 * previous scan, logs compliance drift events, and dispatches Email/Webhook alerts.
 */
export async function runMonitoredDomainScan(
  input: MonitoredScanInput
): Promise<MonitoredScanResult> {
  const admin = getSupabaseAdmin();
  const previousScan =
    input.previousScanId && isValidReportId(input.previousScanId)
      ? await getScanReport(input.previousScanId)
      : null;

  const { report, proberRegion } = await executeScan(input.domain);
  await saveScanReport(report, proberRegion);

  const checkedAt = new Date().toISOString();

  if (admin) {
    const updateWithChecked = await admin
      .from('org_domains')
      .update({ last_scan_id: report.id, last_checked_at: checkedAt })
      .eq('id', input.domainRowId)
      .eq('org_id', input.orgId);

    // Graceful fallback if Sprint 5 `last_checked_at` column is not migrated yet
    if (updateWithChecked.error) {
      await admin
        .from('org_domains')
        .update({ last_scan_id: report.id })
        .eq('id', input.domainRowId)
        .eq('org_id', input.orgId);
    }
  }

  const { settings } = await getAlertSettingsForOrg(
    input.orgId,
    input.fallbackAlertEmail ?? null
  );

  const drifts = detectScanDrift(previousScan, report, {
    minScoreDrop: settings.minScoreDrop,
  });

  const alertable = filterAlertableDrifts(drifts, {
    alertOnMlKemLoss: settings.alertOnMlKemLoss,
    alertOnScoreDrop: settings.alertOnScoreDrop,
  });

  let notifiedEmail = false;
  let notifiedWebhook = false;

  if (alertable.length > 0) {
    const dispatched = await dispatchDriftNotifications(
      {
        emailEnabled: settings.emailEnabled,
        alertEmail: settings.alertEmail,
        webhookUrl: settings.webhookUrl,
      },
      {
        organizationName: input.organizationName,
        domain: report.domain,
        currentScanId: report.id,
        drifts: alertable,
      },
      input.requestOrigin
    );
    notifiedEmail = dispatched.notifiedEmail;
    notifiedWebhook = dispatched.notifiedWebhook;
  }

  if (admin && drifts.length > 0) {
    const rows = drifts.map((d) => ({
      org_id: input.orgId,
      domain: report.domain,
      previous_scan_id: previousScan?.id ?? null,
      current_scan_id: report.id,
      severity: d.severity,
      event_type: d.eventType,
      summary: d.summary,
      score_before: d.scoreBefore,
      score_after: d.scoreAfter,
      notified_email: d.severity !== 'info' && notifiedEmail,
      notified_webhook: d.severity !== 'info' && notifiedWebhook,
    }));
    // Ignore error gracefully if `drift_events` table is not migrated yet
    await admin.from('drift_events').insert(rows);
  }

  return {
    report,
    drifts,
    notifiedEmail,
    notifiedWebhook,
  };
}
