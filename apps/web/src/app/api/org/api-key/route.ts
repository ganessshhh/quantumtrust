import { NextResponse } from 'next/server';
import { rotateOrgApiKey } from '@/lib/org-store';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const rawKey = await rotateOrgApiKey(user.id, user.email);
  if (!rawKey) {
    return NextResponse.json(
      { error: 'Unable to generate API key.' },
      { status: 500 }
    );
  }

  // Raw key is returned once and never stored in plaintext (only SHA-256 hash is persisted)
  return NextResponse.json(
    { ok: true, apiKey: rawKey },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
