import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Service — Pyss',
  description:
    'Terms of Service governing acceptable use, scope disclaimers, billing, and liability for Pyss (Post-quantum Yardstick for Security Status).',
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <section className="space-y-2 border-b border-zinc-200/80 pb-6 dark:border-zinc-800/80">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
          Legal · Terms
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
          Terms of Service
        </h1>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          Last updated: December 6, 2026 · Operator: Pyss (https://www.pyss.site)
        </p>
      </section>

      <div className="space-y-8 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300 sm:text-sm">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            1. Service Overview
          </h2>
          <p>
            Pyss (Post-quantum Yardstick for Security Status) provides live external TLS 1.3 /
            hybrid post-quantum probing, scheduled drift monitoring, CI/CD CycloneDX 1.6 CBOM
            ingestion, hosted Trust Pages, and audit export generation. By accessing or using Pyss,
            you agree to these Terms and our{' '}
            <Link href="/privacy" className="text-emerald-600 underline dark:text-emerald-400">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            2. Acceptable Use
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              You may only probe publicly reachable hostnames you own, operate, or are legitimately
              evaluating in good faith.
            </li>
            <li>
              You must not attempt to bypass rate limits, SSRF controls, port restrictions, or
              authentication boundaries, nor use Pyss for denial-of-service, reconnaissance against
              private networks, or unauthorized load generation.
            </li>
            <li>
              We reserve the right to throttle, block, or suspend accounts or IPs that abuse the
              scanning or webhook infrastructure.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            3. Engineering Telemetry — Not Formal Compliance Certification
          </h2>
          <p>
            Pyss scores, PDF packs, CSV questionnaires, and framework alignment indicators (NIST IR
            8547, EU NIS2/DORA, India RBI Q-SAFE / CERT-In) represent empirical point-in-time
            external TLS observations and engineering guidance. They do <strong>not</strong>{' '}
            constitute legal advice, a formal regulatory audit, or official compliance certification.
            See our{' '}
            <Link
              href="/methodology"
              className="text-emerald-600 underline dark:text-emerald-400"
            >
              Scoring Methodology
            </Link>{' '}
            for exact scope boundaries.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            4. Paid Plans, Cancellations &amp; Refunds
          </h2>
          <p>
            Paid plans (Pro, Enterprise, and the 1-Week Audit Sprint) are billed transparently in
            INR or USD as shown on{' '}
            <Link href="/pricing" className="text-emerald-600 underline dark:text-emerald-400">
              Compare Plans
            </Link>
            . Payments via Razorpay Checkout are one-time passes (no surprise auto-renewal charges)
            unless explicitly agreed on a custom enterprise invoice. Refunds and cancellations are
            governed by our{' '}
            <Link href="/refunds" className="text-emerald-600 underline dark:text-emerald-400">
              Cancellation &amp; Refund Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            5. Availability &amp; Limitation of Liability
          </h2>
          <p>
            Pyss is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or
            merchantability. To the maximum extent permitted by applicable law, Pyss&apos;s total
            aggregate liability for any claim arising from your use of the service shall not exceed
            the fees you actually paid to Pyss in the 3 months preceding the claim.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">6. Contact</h2>
          <p>
            Questions about these Terms? Email{' '}
            <a
              href="mailto:support@pyss.site"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              support@pyss.site
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
