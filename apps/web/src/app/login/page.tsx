import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/AuthForm';
import { PyssMark } from '@/components/PyssLogo';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in — Pyss',
};

export default async function LoginPage() {
  const user = await getAuthenticatedUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <div className="flex flex-col items-center space-y-3 text-center">
        <PyssMark className="h-11 w-11" />
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Sign in to Pyss
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Post-quantum Yardstick for Security Status
          </p>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
          Monitor your production domains, automate daily PQC drift alerts, upload zero-source-code
          CBOMs, and publish your hosted Trust Center.
        </p>
      </div>

      <AuthForm
        supabaseUrl={process.env['NEXT_PUBLIC_SUPABASE_URL'] ?? null}
        supabaseAnonKey={process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY'] ?? null}
      />
    </div>
  );
}
