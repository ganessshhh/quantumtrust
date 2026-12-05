import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ORG_SLUG_REGEX, getOrCreateOrganizationForUser } from '@/lib/org-store';
import { getPlanEntitlements } from '@/lib/plans';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_TRUST_FRAMEWORKS = [
  'NIST IR 8547',
  'EU NIS2 / DORA',
  'India RBI Q-SAFE / CERT-In',
] as const;

const UpdateTrustPageSchema = z
  .object({
    orgName: z.string().trim().min(1).max(100),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        ORG_SLUG_REGEX,
        'Slug must be 3–50 lowercase letters, numbers, or hyphens.'
      ),
    isPublic: z.boolean(),
    headline: z.string().trim().max(200),
    contactEmail: z
      .string()
      .trim()
      .max(254)
      .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
        message: 'Invalid contact email address.',
      }),
    enabledFrameworks: z
      .array(z.enum(ALLOWED_TRUST_FRAMEWORKS))
      .min(1, 'Select at least one framework.'),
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
  const parsed = UpdateTrustPageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid settings.' },
      { status: 400 }
    );
  }

  const org = await getOrCreateOrganizationForUser(user.id, user.email);
  if (!org) {
    return NextResponse.json({ error: 'Workspace unavailable.' }, { status: 500 });
  }

  const entitlements = getPlanEntitlements(org.plan, user.email);
  if (parsed.data.isPublic && !entitlements.allowPublicTrustPage) {
    return NextResponse.json(
      {
        error: 'Publishing a live Hosted Trust Center requires the Pro plan. You can still customize and save your private draft.',
        code: 'PLAN_REQUIRED',
        requiredPlan: 'pro',
      },
      { status: 403 }
    );
  }

  const { error: orgErr } = await admin
    .from('organizations')
    .update({
      name: parsed.data.orgName,
      slug: parsed.data.slug,
    })
    .eq('id', org.id)
    .eq('owner_user_id', user.id);

  if (orgErr) {
    return NextResponse.json(
      { error: 'That trust page slug is already taken. Try a different slug.' },
      { status: 409 }
    );
  }

  const { error: trustErr } = await admin
    .from('trust_pages')
    .upsert(
      {
        org_id: org.id,
        is_public: parsed.data.isPublic,
        headline: parsed.data.headline || `${parsed.data.orgName} — PQC Readiness`,
        contact_email: parsed.data.contactEmail || null,
        enabled_frameworks: parsed.data.enabledFrameworks,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'org_id' }
    );

  if (trustErr) {
    return NextResponse.json({ error: 'Failed to update trust page.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, slug: parsed.data.slug });
}
