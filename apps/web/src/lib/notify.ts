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
    'https://pyss.site';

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

export interface RefundRequestEmailInput {
  requestId: string;
  orgName: string;
  orgSlug: string;
  userEmail: string;
  plan: string;
  paymentId: string;
  reason: string;
}

/**
 * Sends a founder alert + customer acknowledgement email for a refund request via Resend.
 * Never throws so the API route stays resilient if email delivery is unconfigured.
 */
export async function sendRefundRequestEmails(
  input: RefundRequestEmailInput
): Promise<boolean> {
  const apiKey = process.env['RESEND_API_KEY']?.trim();
  const alertTo = process.env['LEAD_ALERT_EMAIL']?.trim();
  if (!apiKey || !alertTo) {
    return false;
  }

  const from =
    process.env['RESEND_FROM_EMAIL']?.trim() ||
    'Pyss Billing <noreply@pyss.site>';

  const safeOrg = escapeHtml(input.orgName);
  const safeEmail = escapeHtml(input.userEmail);
  const safePlan = escapeHtml(input.plan);
  const safePaymentId = escapeHtml(input.paymentId);
  const safeReason = escapeHtml(input.reason);
  const safeRef = escapeHtml(input.requestId);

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
        reply_to: input.userEmail,
        subject: `[Pyss Refund Request] ${input.orgName} — ${input.paymentId}`,
        text: [
          'New Refund Request Submitted',
          '----------------------------',
          `Workspace:  ${input.orgName} (${input.orgSlug})`,
          `User Email: ${input.userEmail}`,
          `Plan:       ${input.plan}`,
          `Payment ID: ${input.paymentId}`,
          `Reason:     ${input.reason}`,
          `Request ID: ${input.requestId}`,
          '',
          'Issue the refund in Razorpay Dashboard; Pyss will automatically downgrade the workspace when refund.processed fires.',
        ].join('\n'),
        html: `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 600px; margin: 0 auto; padding: 24px;">
    <h2 style="margin: 0 0 12px; font-size: 18px;">Refund Request Received</h2>
    <table style="width: 100%; border-collapse: collapse; font-size: 14px; border: 1px solid #e2e8f0;">
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b; width: 130px;">Workspace</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${safeOrg}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">User Email</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safeEmail}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Plan</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${safePlan}</td></tr>
      <tr><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Payment ID</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${safePaymentId}</td></tr>
      <tr><td style="padding: 8px 12px; color: #64748b; vertical-align: top;">Reason</td><td style="padding: 8px 12px; white-space: pre-wrap;">${safeReason}</td></tr>
    </table>
    <p style="margin: 14px 0 0; font-size: 13px; color: #475569;">Issue the refund in Razorpay Dashboard; Pyss automatically downgrades the workspace when <code>refund.processed</code> arrives.</p>
    <p style="margin: 8px 0 0; font-size: 12px; color: #94a3b8;">Reference: ${safeRef}</p>
  </body>
</html>`,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
      cache: 'no-store',
    });

    if (!res.ok) return false;

    if (
      process.env['RESEND_SEND_CONFIRMATION'] === 'true' &&
      !from.includes('onboarding@resend.dev')
    ) {
      await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [input.userEmail],
          reply_to: alertTo,
          subject: `Pyss refund request received (${input.paymentId})`,
          text: `Hi ${input.orgName},\n\nWe received your refund request for payment ${input.paymentId} (Reference: ${input.requestId}).\n\nEligible refunds under our 7-day refund policy are processed back to your original payment method within 5–7 business days via Razorpay. You can review our full policy at https://www.pyss.site/refunds or reply to this email anytime.\n\n— Pyss Billing (support@pyss.site)`,
          html: `<p>Hi ${safeOrg},</p><p>We received your refund request for payment <code>${safePaymentId}</code> (Reference: <code>${safeRef}</code>).</p><p>Eligible refunds under our 7-day refund policy are processed back to your original payment method within 5&ndash;7 business days via Razorpay. Review the full policy at <a href="https://www.pyss.site/refunds">pyss.site/refunds</a> or reply to this email anytime.</p><p>&mdash; Pyss Billing (support@pyss.site)</p>`,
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
