import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — Pyss',
  description:
    'How Pyss collects, uses, retains, and deletes data across public scans, workspace accounts, monitoring alerts, and Razorpay billing.',
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <section className="space-y-2 border-b border-zinc-200/80 pb-6 dark:border-zinc-800/80">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
          Legal · Privacy
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
          Privacy Policy
        </h1>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          Last updated: December 6, 2026 · Operator: Pyss (https://www.pyss.site)
        </p>
      </section>

      <div className="space-y-8 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            1. What Information We Collect
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-xs sm:text-sm">
            <li>
              <strong>Public Endpoint Scans:</strong> When you scan a hostname, we store the target
              domain, port, resolved public IP, public TLS handshake parameters, public certificate
              chain metadata, root HTTP status/HSTS/server headers, and public{' '}
              <code className="font-mono text-xs">/.well-known</code> OIDC/JWKS metadata.
            </li>
            <li>
              <strong>Account &amp; Workspace Data:</strong> When you sign in (email/password or
              GitHub/Google OAuth via Supabase Auth), we store your email address, organization
              name/slug, monitored domain list, alert preferences (alert email and optional webhook
              URL), and SHA-256 hash of any CLI API key you generate.
            </li>
            <li>
              <strong>CI/CD CBOM Uploads:</strong> If you use{' '}
              <code className="font-mono text-xs">@quantumtrust/cli --upload</code>, only CycloneDX
              1.6 algorithm metadata, repository name, commit SHA, and schema lint findings are
              stored. <strong>Pyss never stores your source code.</strong>
            </li>
            <li>
              <strong>Billing &amp; Refund Records:</strong> Payments are processed by Razorpay. Pyss
              stores your Razorpay order ID, payment ID (<code className="font-mono text-xs">pay_...</code>),
              refund ID, plan tier, currency, and amount. Pyss never sees or stores card numbers,
              CVVs, UPI PINs, or bank login credentials.
            </li>
            <li>
              <strong>Operational Logs:</strong> We process IP addresses transiently in memory for
              rate-limiting abuse protection on <code className="font-mono text-xs">/api/scan</code>.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            2. Public Scan Permalinks &amp; Trust Pages
          </h2>
          <p className="text-xs sm:text-sm">
            Every scan generates a unique UUID permalink (<code className="font-mono text-xs">/report/&lt;uuid&gt;</code>)
            and export links that are <strong>readable by anyone who has the URL</strong>. Do not
            submit confidential internal hostnames. Published Trust Pages (
            <code className="font-mono text-xs">/trust/&lt;slug&gt;</code>) are private by default
            and become publicly accessible only when you explicitly toggle publishing on in your
            dashboard.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            3. Subprocessors &amp; Infrastructure Providers
          </h2>
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200/80 bg-zinc-50 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                  <th className="px-4 py-2.5 font-medium">Provider</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                <tr>
                  <td className="px-4 py-2.5 font-semibold">Vercel</td>
                  <td className="px-4 py-2.5">Web hosting, serverless compute, and scheduled monitoring cron</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold">Supabase</td>
                  <td className="px-4 py-2.5">Postgres database storage and user authentication</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold">Resend</td>
                  <td className="px-4 py-2.5">Transactional auth, drift alert, and billing emails</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold">Razorpay</td>
                  <td className="px-4 py-2.5">PCI-DSS payment processing and refund settlement</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            4. Data Retention &amp; Deletion Rights
          </h2>
          <p className="text-xs sm:text-sm">
            Public scan reports are retained for up to <strong>90 days</strong> (or longer while
            actively linked to a monitored workspace history) to support trend sparklines and shared
            audit links. Workspace owners can delete scan reports for domains they monitor directly
            from the report page, remove monitored domains anytime in{' '}
            <Link href="/dashboard" className="text-emerald-600 underline dark:text-emerald-400">
              Dashboard
            </Link>
            , or request full account/data deletion or public report takedown by emailing{' '}
            <a
              href="mailto:support@pyss.site"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              support@pyss.site
            </a>
            . We fulfill verified deletion requests within 7 business days.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">5. Contact</h2>
          <p className="text-xs sm:text-sm">
            Privacy questions or data deletion requests:{' '}
            <a
              href="mailto:support@pyss.site"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              support@pyss.site
            </a>
            . Security reports:{' '}
            <a
              href="mailto:security@pyss.site"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              security@pyss.site
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
