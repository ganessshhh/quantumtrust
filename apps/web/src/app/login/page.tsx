import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/AuthForm';
import { PyssMark } from '@/components/PyssLogo';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in — Pyss',
};

function safeNextPath(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

export default async function LoginPage(props: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await props.searchParams;
  const nextPath = safeNextPath(params.next);

  const user = await getAuthenticatedUser();
  if (user) {
    redirect(nextPath);
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-10">
      <div className="flex flex-col items-center space-y-3 text-center">
        <PyssMark className="h-10 w-10" />
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Sign in to Pyss
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monitor domains, get drift alerts, and export PDF audit packs.
          </p>
        </div>
      </div>

      <AuthForm
        supabaseUrl={process.env['NEXT_PUBLIC_SUPABASE_URL'] ?? null}
        supabaseAnonKey={process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY'] ?? null}
        nextPath={nextPath}
      />
    </div>
  );
}
