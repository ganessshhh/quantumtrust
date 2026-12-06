import type { Metadata } from 'next';
import Link from 'next/link';
import { Lock, Server, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Security & Trust Architecture — Pyss',
  description:
    'How Pyss protects scanner infrastructure against SSRF, isolates multi-tenant workspaces, verifies Razorpay webhooks, and handles vulnerability reports.',
};

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-12">
      {/* Header */}
      <section className="space-y-3 border-b border-zinc-200/80 pb-8 dark:border-zinc-800/80">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
          Security Architecture
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
          How Pyss stays safe
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Public network scanners must be built defensively from day one. Here are the concrete
          controls enforced across our prober, web app, database, and billing pipeline.
        </p>
      </section>

      {/* 3 Pillars */}
      <section className="grid gap-5 md:grid-cols-3">
        <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
          <Server className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">SSRF &amp; Prober Defense</h2>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Strict hostname syntax validation, port allowlist (<code className="font-mono">443</code>{' '}
            and <code className="font-mono">8443</code> only), DNS resolution checks blocking all
            private, loopback, link-local, carrier-grade NAT, and cloud metadata IPv4/IPv6 ranges,
            plus pinned-IP dialing to prevent DNS rebinding.
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
          <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Zero Source Code Stored</h2>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            The <code className="font-mono">@quantumtrust/cli</code> CBOM scanner executes locally
            in your CI environment. Only CycloneDX 1.6 algorithm metadata and file/line schema lint
            summaries are uploaded — never source files or secrets.
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Tenant &amp; Payment Isolation</h2>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            All Supabase Postgres tables enforce Row-Level Security (RLS) scoped to{' '}
            <code className="font-mono">auth.uid()</code>. CLI API keys are stored only as SHA-256
            hashes verified in constant time. Razorpay checkouts and webhooks use constant-time
            HMAC-SHA256 verification and server-side order re-checks.
          </p>
        </div>
      </section>

      {/* Detailed Controls Table */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          Control Matrix
        </h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 bg-zinc-50 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                <th className="px-4 py-2.5 font-medium">Surface</th>
                <th className="px-4 py-2.5 font-medium">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700 dark:divide-zinc-800/80 dark:text-zinc-300">
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-950 dark:text-white">
                  Outbound Probes &amp; Webhooks
                </td>
                <td className="px-4 py-2.5">
                  Shared <code className="font-mono">validateTarget()</code> SSRF guard blocks
                  RFC 1918, loopback, link-local (<code className="font-mono">169.254.0.0/16</code>),
                  ULA (<code className="font-mono">fc00::/7</code>), IPv4-mapped IPv6, and non-HTTPS
                  webhook destinations.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-950 dark:text-white">
                  Request &amp; Abuse Limits
                </td>
                <td className="px-4 py-2.5">
                  Per-IP rate limiting on <code className="font-mono">/api/scan</code>, strict 4 KB
                  JSON body cap, bounded probe timeouts, and strict Zod schema validation on every
                  API route.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-950 dark:text-white">
                  Browser &amp; Export Safety
                </td>
                <td className="px-4 py-2.5">
                  Strict Content-Security-Policy (CSP), HSTS, <code className="font-mono">X-Frame-Options: DENY</code>,
                  HTML-escaped alert emails, and CWE-1236 formula-injection sanitization on CSV exports.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-950 dark:text-white">
                  Payments (Razorpay)
                </td>
                <td className="px-4 py-2.5">
                  Pyss never receives or stores card numbers, UPI PINs, or bank credentials. All
                  payment UI runs on Razorpay&apos;s PCI-DSS compliant checkout; activation and
                  refund downgrades require HMAC-SHA256 signature verification.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-950 dark:text-white">
                  Scheduled Monitoring
                </td>
                <td className="px-4 py-2.5">
                  Daily cron endpoint (<code className="font-mono">/api/cron/monitor</code>) is
                  gated by constant-time <code className="font-mono">CRON_SECRET</code> bearer
                  token comparison.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Vulnerability Disclosure */}
      <section className="space-y-3 rounded-xl border border-zinc-200 bg-white p-6 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-400">
        <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
          Vulnerability Disclosure &amp; Responsible Reporting
        </h2>
        <p>
          If you discover a security vulnerability in Pyss, please email{' '}
          <a
            href="mailto:security@pyss.site"
            className="font-medium text-emerald-600 underline dark:text-emerald-400"
          >
            security@pyss.site
          </a>{' '}
          with reproduction steps and impact details. We acknowledge reports within{' '}
          <strong>48 hours</strong> and work directly with researchers to validate and remediate
          confirmed issues before public disclosure. Please do not perform volumetric denial-of-service
          testing or access data belonging to other users.
        </p>
        <p>
          Related policies:{' '}
          <Link href="/privacy" className="text-emerald-600 underline dark:text-emerald-400">
            Privacy Policy
          </Link>{' '}
          ·{' '}
          <Link href="/terms" className="text-emerald-600 underline dark:text-emerald-400">
            Terms of Service
          </Link>{' '}
          ·{' '}
          <Link href="/methodology" className="text-emerald-600 underline dark:text-emerald-400">
            Scoring Methodology
          </Link>
        </p>
      </section>
    </div>
  );
}
