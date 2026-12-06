import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Clock, CreditCard, Mail } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Cancellation & Refund Policy — Pyss',
  description:
    'Clear 7-day refund policy for Pyss Pro & Enterprise plans, pre-kickoff refund terms for 1-Week Audit Sprints, and Razorpay settlement timelines.',
};

export default function RefundsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <section className="space-y-2 border-b border-zinc-200/80 pb-6 dark:border-zinc-800/80">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
          Billing · Transparency
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
          Cancellation &amp; Refund Policy
        </h1>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          Last updated: December 6, 2026 · Operator: Pyss (https://www.pyss.site)
        </p>
      </section>

      {/* At-a-Glance Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#121215]">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <div className="text-xs font-bold text-zinc-950 dark:text-white">7-Day Full Refund</div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Pro &amp; Enterprise upgrades are eligible for a full refund within 7 calendar days.
          </p>
        </div>
        <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#121215]">
          <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <div className="text-xs font-bold text-zinc-950 dark:text-white">No Lock-In</div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Razorpay Checkout orders are one-time passes — no surprise recurring charges.
          </p>
        </div>
        <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#121215]">
          <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <div className="text-xs font-bold text-zinc-950 dark:text-white">5–7 Business Days</div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Approved refunds settle back to your original UPI, card, or bank via Razorpay.
          </p>
        </div>
      </section>

      {/* Policy Details */}
      <div className="space-y-8 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300 sm:text-sm">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            1. Starter, Pro &amp; Enterprise Workspace Plans
          </h2>
          <p>
            If Pyss Starter ($24 / ₹1,999), Pro ($99 / ₹8,299), or Enterprise ($349 / ₹29,299)
            isn&apos;t the right fit for your team, you may request a{' '}
            <strong>100% full refund within 7 calendar days</strong> of your payment date. Upon
            refund processing, your workspace automatically reverts to the Free tier (your account
            and up to 2 monitored domains remain intact).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            2. 1-Week Audit Pack Sprint
          </h2>
          <p>
            Because the 1-Week Audit Pack Sprint ($975 / ₹81,999 flat) includes dedicated hands-on
            engineering review, CI CBOM setup, and custom Executive PDF preparation, it is{' '}
            <strong>100% refundable anytime before kickoff</strong>. Once sprint kickoff has begun
            and engineering deliverables are in progress, fees are non-refundable unless Pyss fails
            to deliver the agreed scope.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            3. Duplicate Charges &amp; Billing Errors
          </h2>
          <p>
            Any accidental duplicate charge or technical billing error is always refunded in full
            regardless of the 7-day window.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            4. How to Request a Refund or Cancellation
          </h2>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              <strong>From your Dashboard (fastest):</strong> Open{' '}
              <Link
                href="/dashboard"
                className="font-medium text-emerald-600 underline dark:text-emerald-400"
              >
                Dashboard → Billing &amp; Refunds
              </Link>{' '}
              and click <strong>Request refund</strong> next to your Razorpay payment ID.
            </li>
            <li>
              <strong>By email:</strong> Send your workspace email and Razorpay payment ID (
              <code className="font-mono text-xs">pay_...</code>) to{' '}
              <a
                href="mailto:support@pyss.site"
                className="font-medium text-emerald-600 underline dark:text-emerald-400"
              >
                support@pyss.site
              </a>
              .
            </li>
          </ol>
          <p className="pt-1">
            We review and initiate eligible refunds within <strong>1–2 business days</strong>.
            Razorpay and your bank/UPI provider typically credit the funds back to your original
            payment source within <strong>5–7 business days</strong>.
          </p>
        </section>

        <section className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xs">
              <div className="font-semibold text-zinc-950 dark:text-white">Billing Support</div>
              <div className="text-zinc-600 dark:text-zinc-400">
                Email{' '}
                <a
                  href="mailto:support@pyss.site"
                  className="font-medium text-emerald-600 underline dark:text-emerald-400"
                >
                  support@pyss.site
                </a>{' '}
                · Response within 1 business day
              </div>
            </div>
          </div>
          <Link
            href="/pricing"
            className="shrink-0 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Compare plans
          </Link>
        </section>
      </div>
    </div>
  );
}
