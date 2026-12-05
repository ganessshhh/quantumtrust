import { TargetValidationError, validateTarget } from '@quantumtrust/pqc-scanner';
import type { DetectedDrift } from './drift.ts';
import { escapeHtml } from './notify.ts';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const REQUEST_TIMEOUT_MS = 5_000;

export interface DriftNotificationPayload {
  organizationName: string;
  domain: string;
  currentScanId: string | null;
  drifts: DetectedDrift[];
  isTest?: boolean;
}

export interface AlertChannelConfig {
  emailEnabled: boolean;
  alertEmail: string | null;
  webhookUrl: string | null;
}

export interface WebhookSyntaxResult {
  ok: true;
  normalizedUrl: string;
  hostname: string;
}

export interface WebhookSyntaxError {
  ok: false;
  error: string;
}

/**
 * Pure synchronous syntax guard for webhook URLs (HTTPS-only, port 443, no embedded creds).
 */
export function validateWebhookUrlSyntax(
  rawUrl: string
): WebhookSyntaxResult | WebhookSyntaxError {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    return { ok: false, error: 'Webhook URL must be between 1 and 512 characters.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid webhook URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Webhook URL must use HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Webhook URL must not include embedded credentials.' };
  }
  if (parsed.port && parsed.port !== '443') {
    return { ok: false, error: 'Webhook URL must use default HTTPS port 443.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return { ok: false, error: 'Internal or localhost webhook hosts are not permitted.' };
  }

  return {
    ok: true,
    normalizedUrl: parsed.toString(),
    hostname: host,
  };
}

/**
 * Full SSRF-hardened webhook validator: checks HTTPS syntax AND resolves DNS against
 * private/loopback/link-local/metadata/CGNAT blocklists before allowing outbound POSTs.
 */
export async function validateWebhookUrl(
  rawUrl: string
): Promise<{ ok: true; normalizedUrl: string } | { ok: false; error: string }> {
  const syntax = validateWebhookUrlSyntax(rawUrl);
  if (!syntax.ok) {
    return syntax;
  }

  try {
    await validateTarget(syntax.hostname, 443);
    return { ok: true, normalizedUrl: syntax.normalizedUrl };
  } catch (err: unknown) {
    if (err instanceof TargetValidationError) {
      return { ok: false, error: `Webhook host blocked: ${err.message}` };
    }
    return { ok: false, error: 'Webhook host could not be resolved safely.' };
  }
}

export function buildDriftAlertEmail(
  payload: DriftNotificationPayload,
  appBaseUrl: string
): { subject: string; html: string; text: string } {
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const reportUrl = payload.currentScanId
    ? `${cleanBase}/report/${payload.currentScanId}`
    : `${cleanBase}/dashboard`;
  const dashboardUrl = `${cleanBase}/dashboard`;

  const hasCritical = payload.drifts.some((d) => d.severity === 'critical');
  const prefix = payload.isTest
    ? '[QuantumTrust Test Alert]'
    : hasCritical
      ? '[QuantumTrust CRITICAL]'
      : '[QuantumTrust Warning]';

  const subject = `${prefix} PQC Drift Detected on ${payload.domain}`;

  const textLines = [
    `${prefix} Post-Quantum Cryptography Drift Alert`,
    '--------------------------------------------------',
    `Organization: ${payload.organizationName}`,
    `Domain:       ${payload.domain}`,
    '',
    'Detected Changes:',
    ...payload.drifts.map(
      (d) => `- [${d.severity.toUpperCase()}] ${d.summary} (Score: ${d.scoreBefore} -> ${d.scoreAfter})`
    ),
    '',
    `Inspect Report: ${reportUrl}`,
    `Dashboard:      ${dashboardUrl}`,
  ];

  const rowsHtml = payload.drifts
    .map((d) => {
      const badgeBg =
        d.severity === 'critical'
          ? '#fef2f2; color: #b91c1c; border: 1px solid #fecaca'
          : d.severity === 'warning'
            ? '#fffbeb; color: #b45309; border: 1px solid #fde68a'
            : '#ecfdf5; color: #047857; border: 1px solid #a7f3d0';
      return `<tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; width: 96px;">
          <span style="display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: uppercase; background: ${badgeBg};">${escapeHtml(d.severity)}</span>
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #0f172a;">${escapeHtml(d.summary)}</td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 12px; color: #475569; white-space: nowrap;">${d.scoreBefore} &rarr; ${d.scoreAfter}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 640px; margin: 0 auto; padding: 24px;">
    <h2 style="margin: 0 0 8px; font-size: 18px;">${escapeHtml(subject)}</h2>
    <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
      Automated continuous monitoring detected a post-quantum posture change for <strong>${escapeHtml(
        payload.domain
      )}</strong> (${escapeHtml(payload.organizationName)}).
    </p>
    <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; margin-bottom: 20px;">
      <thead>
        <tr style="background: #f8fafc; text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b;">
          <th style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">Severity</th>
          <th style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">Change</th>
          <th style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">Score</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <p style="margin: 0 0 12px;">
      <a href="${escapeHtml(reportUrl)}" style="display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 13px; padding: 9px 16px; border-radius: 8px;">View Full PQC Report</a>
      <a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; margin-left: 12px; color: #4f46e5; text-decoration: none; font-size: 13px; font-weight: 500;">Open Dashboard &rarr;</a>
    </p>
    <p style="margin: 20px 0 0; font-size: 12px; color: #94a3b8;">
      You are receiving this because automated drift alerts are enabled for your QuantumTrust workspace.
    </p>
  </body>
</html>`;

  return { subject, html, text: textLines.join('\n') };
}

export async function sendDriftAlertEmail(
  recipientEmail: string,
  payload: DriftNotificationPayload,
  requestOrigin?: string
): Promise<boolean> {
  const apiKey = process.env['RESEND_API_KEY']?.trim();
  if (!apiKey || !recipientEmail.trim()) {
    return false;
  }

  const from =
    process.env['RESEND_FROM_EMAIL']?.trim() ||
    'QuantumTrust Alerts <onboarding@resend.dev>';
  const appBaseUrl =
    process.env['NEXT_PUBLIC_APP_URL']?.trim() ||
    requestOrigin ||
    'https://quantumtrust.vercel.app';

  const { subject, html, text } = buildDriftAlertEmail(payload, appBaseUrl);

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [recipientEmail.trim()],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendDriftWebhook(
  webhookUrl: string,
  payload: DriftNotificationPayload,
  requestOrigin?: string
): Promise<boolean> {
  // Always re-validate DNS right before dispatch to defend against DNS rebinding
  const check = await validateWebhookUrl(webhookUrl);
  if (!check.ok) {
    return false;
  }

  const appBaseUrl = (
    process.env['NEXT_PUBLIC_APP_URL']?.trim() ||
    requestOrigin ||
    'https://quantumtrust.vercel.app'
  ).replace(/\/+$/, '');
  const reportUrl = payload.currentScanId
    ? `${appBaseUrl}/report/${payload.currentScanId}`
    : `${appBaseUrl}/dashboard`;

  const headline = payload.isTest
    ? `QuantumTrust Test Alert — ${payload.domain}`
    : `QuantumTrust PQC Drift Alert — ${payload.domain}`;

  const summaryLines = payload.drifts
    .map(
      (d) => `• *[${d.severity.toUpperCase()}]* ${d.summary} (${d.scoreBefore} → ${d.scoreAfter})`
    )
    .join('\n');

  // Slack & Discord-compatible payload with structured QuantumTrust metadata
  const body = {
    text: `${headline}\n${summaryLines}\nReport: ${reportUrl}`,
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*${headline}*\n${summaryLines}\n<${reportUrl}|View Full PQC Report>`,
        },
      },
    ],
    quantumtrust: {
      event: payload.isTest ? 'pqc.drift.test' : 'pqc.drift.detected',
      organization: payload.organizationName,
      domain: payload.domain,
      reportUrl,
      drifts: payload.drifts,
      sentAt: new Date().toISOString(),
    },
  };

  try {
    const res = await fetch(check.normalizedUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'QuantumTrust-Monitor/1.0',
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function dispatchDriftNotifications(
  channels: AlertChannelConfig,
  payload: DriftNotificationPayload,
  requestOrigin?: string
): Promise<{ notifiedEmail: boolean; notifiedWebhook: boolean }> {
  const [notifiedEmail, notifiedWebhook] = await Promise.all([
    channels.emailEnabled && channels.alertEmail
      ? sendDriftAlertEmail(channels.alertEmail, payload, requestOrigin)
      : Promise.resolve(false),
    channels.webhookUrl
      ? sendDriftWebhook(channels.webhookUrl, payload, requestOrigin)
      : Promise.resolve(false),
  ]);

  return { notifiedEmail, notifiedWebhook };
}
