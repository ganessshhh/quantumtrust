import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Cloud,
  Globe2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import rawDataset from '@/data/benchmark-2026.json';
import { BenchmarkExplorer } from '@/components/BenchmarkExplorer';
import type { BenchmarkDataset } from '@/lib/benchmark-types';

const dataset = rawDataset as unknown as BenchmarkDataset;

export const metadata: Metadata = {
  title: '2026 Post-Quantum Cryptography Readiness Benchmark — Pyss',
  description: `Live OpenSSL ${dataset.meta.opensslVersion} empirical benchmark by Pyss (Post-quantum Yardstick for Security Status) of ${dataset.summary.totalDomains} B2B SaaS, Fintech, Cloud, Identity, India BFSI, and AI domains testing hybrid X25519MLKEM768 adoption.`,
};

function gradeBarColor(grade: string): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'bg-emerald-500';
    case 'B':
      return 'bg-sky-500';
    case 'C':
      return 'bg-amber-500';
    case 'D':
      return 'bg-orange-500';
    default:
      return 'bg-rose-500';
  }
}

export default function BenchmarkPage() {
  const { meta, summary, sectors, edgeBreakdown, gradeDistribution, results } = dataset;

  return (
    <div className="space-y-8">
      {/* Elevated Benchmark Header */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] sm:p-8">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              <BarChart3 className="h-3.5 w-3.5" />
              Pyss 2026 Empirical Research · {summary.totalDomains} Public Domains
            </div>

            <h1 className="text-3xl font-bold tracking-[-0.03em] text-slate-950 dark:text-white sm:text-4xl">
              State of Post-Quantum Cryptography Readiness
            </h1>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
              Live OpenSSL <code className="font-mono text-xs">{meta.opensslVersion}</code>{' '}
              measurement of hybrid <code className="font-mono text-xs">X25519MLKEM768</code> TLS
              1.3 adoption, CDN edge dependency, ClientHello fragmentation, and public OIDC/JWKS
              ML-DSA JWT bloat across 6 enterprise sectors.
            </p>

            <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-500">
              Probed{' '}
              {new Date(meta.generatedAt).toLocaleDateString('en-US', {
                dateStyle: 'long',
              })}{' '}
              · {summary.reachableCount} reachable / {summary.totalDomains} tested · Avg score{' '}
              {summary.avgScore}/100
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            Test your own domain
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Top KPI Strip */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="grid divide-y divide-slate-200/80 dark:divide-zinc-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="space-y-1.5 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span>Hybrid ML-KEM Active</span>
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-slate-950 tabular-nums dark:text-white">
              {summary.mlkemAdoptionPct}%
            </div>
            <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              {summary.mlkemCount} of {summary.reachableCount} reachable domains
            </p>
          </div>

          <div className="space-y-1.5 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span>Edge-Dependent PQC</span>
              <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="text-3xl font-bold text-slate-950 tabular-nums dark:text-white">
              {summary.edgeDependentMlkemPct}%
            </div>
            <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              {summary.edgeDependentMlkemCount} via CDN · only {summary.directOriginMlkemCount}{' '}
              direct origin
            </p>
          </div>

          <div className="space-y-1.5 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span>Classical-Only (HNDL Risk)</span>
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="text-3xl font-bold text-slate-950 tabular-nums dark:text-white">
              {summary.classicalOnlyPct}%
            </div>
            <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              {summary.classicalOnlyCount} endpoints lack hybrid KEM
            </p>
          </div>

          <div className="space-y-1.5 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span>Breakage &amp; Bloat Signals</span>
              <Globe2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="text-3xl font-bold text-slate-950 tabular-nums dark:text-white">
              {summary.fragmentationHighCount + summary.oidcExposedCount}
            </div>
            <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              {summary.fragmentationHighCount} frag drops · {summary.oidcExposedCount} OIDC JWT
              bloat
            </p>
          </div>
        </div>
      </section>

      {/* Key Insight Callout */}
      <section className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-5 py-4 text-xs leading-relaxed text-sky-950 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-100">
        <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <p>
          <strong className="font-semibold">Key Finding — The CDN Illusion: </strong>
          {summary.edgeDependentMlkemPct}% of all endpoints negotiating{' '}
          <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-sky-900 dark:bg-zinc-900 dark:text-sky-200">
            X25519MLKEM768
          </code>{' '}
          inherit post-quantum TLS solely from an edge CDN (primarily Cloudflare, Google GFE, or
          AWS CloudFront). Only <strong>{summary.directOriginMlkemCount}</strong> direct-origin
          endpoints negotiated hybrid ML-KEM — meaning most teams still have unverified origin TLS,
          internal JWT signing keys, and database schemas ahead of 2027–2030 compliance deadlines.
        </p>
      </section>

      {/* Sector & Edge/Grade Breakdowns */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Sector Adoption Bars */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Hybrid ML-KEM Adoption by Sector
            </h2>
            <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              Sorted by % enabled
            </span>
          </div>

          <div className="space-y-4">
            {sectors.map((s) => (
              <div key={s.sector} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-zinc-200">
                    {s.sector}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                    <strong className="text-slate-900 dark:text-white">{s.mlkemPct}%</strong> (
                    {s.mlkemCount}/{s.reachable}) · Avg {s.avgScore}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                    style={{ width: `${Math.min(100, s.mlkemPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Edge Providers + Grade Distribution */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Who Actually Terminates Hybrid ML-KEM?
              </h2>
              <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                Top providers
              </span>
            </div>

            <div className="divide-y divide-slate-100 text-xs dark:divide-zinc-800/80">
              {edgeBreakdown.slice(0, 6).map((e) => (
                <div key={e.provider} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-medium text-slate-800 dark:text-zinc-200">
                      {e.provider}
                    </span>
                    <span className="ml-2 font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                      ({e.total} scanned)
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {e.mlkemCount}
                    </strong>{' '}
                    ML-KEM ({e.shareOfAllMlkemPct}% share)
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Grade Distribution
              </h2>
              <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                TLS 1.3: {summary.tls13Pct}% · Root HSTS: {summary.hstsPct}%
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2.5 text-center">
              {gradeDistribution.map((g) => (
                <div key={g.grade} className="space-y-1.5">
                  <div className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                    {g.grade}
                  </div>
                  <div className="mx-auto flex h-16 w-full items-end overflow-hidden rounded-md bg-slate-100 p-1 dark:bg-zinc-800/90">
                    <div
                      className={`w-full rounded-sm ${gradeBarColor(g.grade)}`}
                      style={{ height: `${Math.max(6, Math.round(g.pct))}%` }}
                    />
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-zinc-400">
                    {g.count}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Filterable Table */}
      <BenchmarkExplorer
        results={results}
        sectors={sectors.map((s) => s.sector)}
      />

      {/* Bottom CTA */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-6 dark:border-indigo-500/25 dark:bg-indigo-500/10 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Not on the list — or want to verify your internal APIs &amp; JWTs?
          </h2>
          <p className="text-xs text-slate-600 dark:text-zinc-300">
            Run a free live OpenSSL 3.5+ probe on your domain in 5 seconds, then request a private
            Founding Pilot CBOM &amp; RFP Audit Pack directly from your report.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
        >
          Scan your domain free
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
