import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase-ssr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return '/dashboard';
  // Strictly allow same-origin relative paths only (prevents open redirect CWE-601)
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\')) {
    return raw;
  }
  return '/dashboard';
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.exchangeCodeForSession(code);
    }
  }

  return NextResponse.redirect(new URL(nextPath, url.origin));
}
