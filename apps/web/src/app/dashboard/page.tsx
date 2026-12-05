import { redirect } from 'next/navigation';
import { DashboardClient } from '@/components/DashboardClient';
import { getDashboardWorkspace } from '@/lib/org-store';
import { isRazorpayConfigured } from '@/lib/razorpay';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getAuthenticatedUser();
  if (!user || !user.email) {
    redirect('/login');
  }

  const workspace = await getDashboardWorkspace(user.id, user.email);
  if (!workspace) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        Unable to load your workspace. Confirm `SUPABASE_SERVICE_ROLE_KEY` and `supabase/schema.sql`
        are configured on your Supabase project.
      </div>
    );
  }

  return (
    <DashboardClient
      initialData={workspace}
      userEmail={user.email}
      razorpayEnabled={isRazorpayConfigured()}
    />
  );
}
