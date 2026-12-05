import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/AuthForm';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getAuthenticatedUser();
  if (user) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          QuantumTrust Workspace
        </h1>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
          Monitor multiple domains, connect the zero-source-code GitHub Action CBOM scanner, and
          publish your hosted PQC Trust Page for enterprise RFPs.
        </p>
      </div>

      <AuthForm
        supabaseUrl={process.env['NEXT_PUBLIC_SUPABASE_URL'] ?? null}
        supabaseAnonKey={process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY'] ?? null}
      />
    </div>
  );
}
