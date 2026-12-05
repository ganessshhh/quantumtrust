import { NextResponse } from 'next/server';
import { dispatchDriftNotifications } from '@/lib/alerts';
import { getAlertSettingsForOrg, getOrCreateOrganizationForUser } from '@/lib/org-store';
import { extractClientKey, leadRateLimiter } from '@/lib/rate-limit';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const limit = leadRateLimiter.check(`test-alert:${user.id}:${extractClientKey(request.headers)}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Please wait a few minutes before sending another test alert.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const { settings } = await getAlertSettingsForOrg(org.id, user.email);

  if (!settings.emailEnabled && !settings.webhookUrl) {
    return NextResponse.json(
      { error: 'Enable email alerts or configure a webhook URL first.' },
      { status: 400 }
    );
  }

  const result = await dispatchDriftNotifications(
    {
      emailEnabled: settings.emailEnabled,
      alertEmail: settings.alertEmail,
      webhookUrl: settings.webhookUrl,
    },
    {
      organizationName: org.name,
      domain: 'example-api.yourcompany.com',
      currentScanId: null,
      isTest: true,
      drifts: [
        {
          severity: 'warning',
          eventType: 'score_drop',
          summary:
            'Test alert: PQC drift notifications are properly connected for your QuantumTrust workspace.',
          scoreBefore: 95,
          scoreAfter: 82,
        },
      ],
    },
    new URL(request.url).origin
  );

  if (!result.notifiedEmail && !result.notifiedWebhook) {
    return NextResponse.json(
      {
        error:
          'No alert channel succeeded. Verify your webhook URL is reachable, or confirm your Resend domain/API key if testing email to an external address.',
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    notifiedEmail: result.notifiedEmail,
    notifiedWebhook: result.notifiedWebhook,
  });
}
