import { NextResponse } from 'next/server';
import { z } from 'zod';
import { validateWebhookUrl } from '@/lib/alerts';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { getPlanEntitlements } from '@/lib/plans';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UpdateAlertSettingsSchema = z
  .object({
    emailEnabled: z.boolean(),
    alertEmail: z.string().trim().email().max(254).optional().or(z.literal('')),
    webhookUrl: z.string().trim().max(512).optional().or(z.literal('')),
    alertOnMlKemLoss: z.boolean(),
    alertOnScoreDrop: z.boolean(),
    minScoreDrop: z.number().int().min(1).max(50),
  })
  .strict();

export async function PATCH(request: Request): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = UpdateAlertSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid alert settings payload.' },
      { status: 400 }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const entitlements = getPlanEntitlements(org.plan, user.email);

  let normalizedWebhook: string | null = null;
  if (parsed.data.webhookUrl && parsed.data.webhookUrl.trim().length > 0) {
    if (!entitlements.allowWebhookAlerts) {
      return NextResponse.json(
        {
          error: 'Slack, Discord, and custom webhook drift alerts require the Pro plan.',
          code: 'PLAN_REQUIRED',
          requiredPlan: 'pro',
        },
        { status: 403 }
      );
    }
    const check = await validateWebhookUrl(parsed.data.webhookUrl);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    normalizedWebhook = check.normalizedUrl;
  }

  const alertEmail =
    parsed.data.alertEmail && parsed.data.alertEmail.trim().length > 0
      ? parsed.data.alertEmail.trim()
      : user.email;

  const { error } = await admin.from('alert_settings').upsert(
    {
      org_id: org.id,
      email_enabled: parsed.data.emailEnabled,
      alert_email: alertEmail,
      webhook_url: normalizedWebhook,
      alert_on_mlkem_loss: parsed.data.alertOnMlKemLoss,
      alert_on_score_drop: parsed.data.alertOnScoreDrop,
      min_score_drop: parsed.data.minScoreDrop,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'org_id' }
  );

  if (error) {
    return NextResponse.json(
      {
        error:
          'Could not save alert settings. Ensure the Sprint 5 SQL migration (supabase/migrations/20261205_monitoring_alerts.sql) has been applied in Supabase.',
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    settings: {
      emailEnabled: parsed.data.emailEnabled,
      alertEmail,
      webhookUrl: normalizedWebhook,
      alertOnMlKemLoss: parsed.data.alertOnMlKemLoss,
      alertOnScoreDrop: parsed.data.alertOnScoreDrop,
      minScoreDrop: parsed.data.minScoreDrop,
    },
  });
}
