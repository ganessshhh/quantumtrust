import type { StoredAuditLead } from './store.ts';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 5_000;

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildFounderAlertEmail(
  lead: StoredAuditLead,
  appBaseUrl: string
): { subject: string; html: string; text: string } {
  const safeCompany = escapeHtml(lead.companyName);
  const safeEmail = escapeHtml(lead.email);
  const safeDomain = escapeHtml(lead.domain ?? 'Not specified');
  const safeFramework = escapeHtml(lead.targetFramework);
  const safeNotes = escapeHtml(lead.notes ?? 'None provided');

  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const reportUrl = lead.scanId ? `${cleanBase}/report/${lead.scanId}` : null;
  const safeReportUrl = reportUrl ? escapeHtml(reportUrl) : null;

  const subject = `[Pyss] New Audit Pack Request — ${lead.companyName}${
    lead.domain ? ` (${lead.domain})` : ''
  }`;

  const text = [
    'New Founding Pilot Audit Pack Request',
    '-------------------------------------',
    `Company:   ${lead.companyName}`,
    `Email:     ${lead.email}`,
    `Domain:    ${lead.domain ?? 'Not specified'}`,
    `Framework: ${lead.targetFramework}`,
    `Report:    ${reportUrl ?? 'Not linked'}`,
    `Notes:     ${lead.notes ?? 'None provided'}`,
    `Lead ID:   ${lead.id}`,
    '',
    'Hit Reply to respond directly to this lead.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 600px; margin: 0 auto; padding: 24px;">
    <h2 style="margin: 0 0 12px; font-size: 18px;">New Audit Pack Request</h2>
    <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
      Someone requested a Founding Pilot PQC &amp; CBOM Audit Pack. Hit <strong>Reply</strong> to email them directly.
    </p>
    <table style="width: 100%; border-collapse: collapse; font-size: 14px; border: 1px solid #e2e8f0;">
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b; width: 130px;">Company</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${safeCompany}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Work Email</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safeEmail}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Domain</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${safeDomain}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Framework</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safeFramework}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Live Report</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${
        safeReportUrl
          ? `<a href="${safeReportUrl}" style="color: #4f46e5;">${safeReportUrl}</a>`
          : 'Not linked'
      }</td></tr>
      <tr><td style="padding: 8px 12px; color: #64748b; vertical-align: top;">Notes</td><td style="padding: 8px 12px; white-space: pre-wrap;">${safeNotes}</td></tr>
    </table>
    <p style="margin: 16px 0 0; font-size: 12px; color: #94a3b8;">Lead ID: ${escapeHtml(lead.id)}</p>
  </body>
</html>`;

  return { subject, html, text };
}

/**
 * Sends a founder alert email via Resend REST API when RESEND_API_KEY and
 * LEAD_ALERT_EMAIL are configured. Never throws so lead capture stays resilient.
 */
export async function sendLeadAlertEmail(
  lead: StoredAuditLead,
  requestOrigin?: string
): Promise<boolean> {
  const apiKey = process.env['RESEND_API_KEY']?.trim();
  const alertTo = process.env['LEAD_ALERT_EMAIL']?.trim();
  if (!apiKey || !alertTo) {
    return false;
  }

  const from =
    process.env['RESEND_FROM_EMAIL']?.trim() ||
    'Pyss Alerts <onboarding@resend.dev>';
  const appBaseUrl =
    process.env['NEXT_PUBLIC_APP_URL']?.trim() ||
    requestOrigin ||
    'https://quantumtrust.vercel.app';

  const { subject, html, text } = buildFounderAlertEmail(lead, appBaseUrl);

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [alertTo],
        reply_to: lead.email,
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
      cache: 'no-store',
    });

    if (!res.ok) {
      return false;
    }

    // Optional confirmation email to the lead (only when custom verified domain is enabled)
    if (
      process.env['RESEND_SEND_CONFIRMATION'] === 'true' &&
      !from.includes('onboarding@resend.dev')
    ) {
      const safeDomain = escapeHtml(lead.domain ?? 'your domain');
      const reportUrl = lead.scanId
        ? `${appBaseUrl.replace(/\/+$/, '')}/report/${lead.scanId}`
        : null;
      await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [lead.email],
          reply_to: alertTo,
          subject: `We received your PQC Audit Pack request (${lead.domain ?? lead.companyName})`,
          text: `Hi ${lead.companyName},\n\nWe received your Founding Pilot PQC & CBOM Audit Pack request for ${
            lead.domain ?? 'your endpoint'
          }.${reportUrl ? `\n\nYour live report link: ${reportUrl}` : ''}\n\nWe'll follow up shortly with next steps.\n\n— Pyss (Post-quantum Yardstick for Security Status)`,
          html: `<p>Hi ${escapeHtml(lead.companyName)},</p><p>We received your Founding Pilot PQC &amp; CBOM Audit Pack request for <code>${safeDomain}</code>.</p>${
            reportUrl
              ? `<p>Live report link: <a href="${escapeHtml(reportUrl)}">${escapeHtml(reportUrl)}</a></p>`
              : ''
          }<p>We will follow up shortly with next steps.</p><p>— Pyss</p>`,
        }),
        signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
        cache: 'no-store',
      }).catch(() => undefined);
    }

    return true;
  } catch {
    return false;
  }
}
