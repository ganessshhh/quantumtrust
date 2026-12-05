import Link from 'next/link';
import { ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';

export default function PricingPage() {
  const tiers = [
    {
      name: 'Free',
      price: '$0',
      period: '/ month',
      description: 'Live OpenSSL 3.5+ verification for developers and initial PQC baselines.',
      ctaLabel: 'Start free',
      ctaHref: '/login',
      highlighted: false,
      features: [
        'Unlimited public single-domain PQC scans',
        'Up to 2 monitored endpoints in Dashboard',
        'Manual rescans & live score trend sparklines',
        'Zero-source-code CI CBOM CLI (@quantumtrust/cli)',
        'Single-endpoint CycloneDX 1.6 CBOM & RFP CSV',
        'Draft Hosted Trust Page preview',
      ],
    },
    {
      name: 'Pro',
      price: '$199',
      period: '/ month',
      description:
        'Automated drift monitoring, Slack alerts, and boardroom Audit Packs for B2B SaaS & fintech teams.',
      ctaLabel: 'Upgrade to Pro',
      ctaHref: '/dashboard',
      highlighted: true,
      features: [
        'Up to 25 monitored domains & API subdomains',
        'Automated daily & weekly scheduled scans',
        'Slack, Discord & custom HTTPS drift webhooks',
        'Boardroom Executive PDF Readiness Certificate',
        'Published Hosted PQC Trust Center (/trust/company)',
        'Immutable PQC drift & remediation audit log',
      ],
    },
    {
      name: 'Enterprise',
      price: '$699',
      period: '/ month',
      description:
        'Full fleet coverage and compliance evidence for regulated BFSI, healthcare, and multi-org teams.',
      ctaLabel: 'Contact for Enterprise',
      ctaHref: '/dashboard',
      highlighted: false,
      features: [
        'Up to 100 monitored domains & gateways',
        'Everything in Pro + custom-domain Trust Center',
        'Multi-repository CI CBOM & schema bloat tracking',
        '12-month compliance drift history for auditors',
        'NIST IR 8547 / EU NIS2 / India RBI Q-SAFE mapping',
        'Dedicated engineering migration review',
      ],
    },
  ];

  return (
    <div className="space-y-12">
      <section className="mx-auto max-w-2xl space-y-3 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          Simple, transparent pricing
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          Pass enterprise PQC reviews in minutes, not weeks
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          Start free with live OpenSSL 3.5+ scans. Upgrade when you need automated drift alerts,
          Executive PDF Audit Packs, and a live Trust Center for procurement.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        {tiers.map((tier) => (
          <div
            key={tier.name}
            className={`flex flex-col justify-between rounded-xl border p-6 shadow-2xs ${
              tier.highlighted
                ? 'border-indigo-600 bg-white ring-1 ring-indigo-600/20 dark:border-indigo-400 dark:bg-[#111114] dark:ring-indigo-400/20'
                : 'border-slate-200 bg-white dark:border-zinc-800 dark:bg-[#111114]'
            }`}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  {tier.name}
                </h2>
                {tier.highlighted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    <Sparkles className="h-3 w-3" />
                    Most popular
                  </span>
                ) : null}
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight text-slate-950 tabular-nums dark:text-white">
                  {tier.price}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400">{tier.period}</span>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                {tier.description}
              </p>

              <ul className="space-y-2.5 border-t border-slate-200/80 pt-5 text-xs text-slate-700 dark:border-zinc-800 dark:text-zinc-300">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6">
              <Link
                href={tier.ctaHref}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                  tier.highlighted
                    ? 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400'
                    : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {tier.ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </section>

      {/* Founding Pilot Audit Pack Sprint */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Need an enterprise RFP answered this week?
            </span>
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              1-Week PQC Readiness &amp; Audit Pack Sprint — $1,950 flat
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
              We scan your entire public domain &amp; API fleet, wire zero-source-code CBOM checks
              into your CI pipeline, publish your live PQC Trust Center, and deliver a boardroom PDF
              Certificate + pre-filled NIST / EU NIS2 / RBI questionnaire pack. Includes 30 days of
              Pro monitoring.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            Request Audit Sprint
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
