import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  FileText,
  Globe,
} from 'lucide-react';
import type { PqcGrade } from '@pyss/pqc-scanner';
import rawBenchmark from '@/data/benchmark-2026.json';
import { ScanForm } from '@/components/ScanForm';
import type { BenchmarkDataset } from '@/lib/benchmark-types';
import { getCuratedRecentScans } from '@/lib/store';

const benchmark = rawBenchmark as unknown as BenchmarkDataset;

export const dynamic = 'force-dynamic';

const YARDSTICK_PILLARS = [
  {
    name: 'Hybrid ML-KEM transport',
    weight: 45,
    note: 'Live OpenSSL 3.5+ handshake forcing X25519MLKEM768 alongside a classical X25519 check.',
  },
  {
    name: 'Certificate chain size',
    weight: 20,
    note: 'Key type, expiry window, and total DER chain bytes measured against 14 KB limits.',
  },
  {
    name: 'Edge, HSTS & JWT bloat',
    weight: 20,
    note: 'Detects CDN termination and estimates ML-DSA-65 JWT growth against 4 KB cookies.',
  },
  {
    name: 'Middlebox stability',
    weight: 15,
    note: 'Compares hybrid vs classical latency to catch firewalls dropping larger ClientHellos.',
  },
];

const TEAM_FEATURES = [
  {
    icon: Activity,
    title: 'Daily drift alerts',
    body: 'Auto-scan your production domains every morning and get notified on Email, Slack, or Discord if a grade slips.',
  },
  {
    icon: FileText,
    title: 'PDF & CBOM exports',
    body: 'Download a clean Executive PDF certificate, CycloneDX 1.6 CBOM, and pre-filled RFP CSV in one click.',
  },
  {
    icon: Globe,
    title: 'Hosted Trust Page',
    body: 'Publish /trust/your-company with live verified scores so security reviews take minutes instead of weeks.',
  },
];

function gradeBadgeClasses(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400';
    case 'B':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400';
    case 'C':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400';
    default:
      return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400';
  }
}

export default async function HomePage() {
  const recentScans = await getCuratedRecentScans(7);

  return (
    <div className="space-y-16">
      {/* Original Hero — Live Scanner Above the Fold */}
      <section className="space-y-8 pt-4">
        <div className="max-w-3xl space-y-4">
          <p className="inline-flex items-center gap-2 font-mono text-xs text-emerald-700 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Post-quantum Yardstick for Security Status
          </p>

          <h1 className="text-4xl font-bold tracking-[-0.035em] text-zinc-950 dark:text-white sm:text-5xl sm:leading-[1.08]">
            The live yardstick for post-quantum TLS readiness.
          </h1>

          <p className="max-w-xl text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">
            Test any domain with native OpenSSL 3.5+ in three seconds. No login required — just
            real handshake telemetry, a 0–100 score, and exact fixes.
          </p>
        </div>

        <ScanForm />

        {/* Live 2026 Benchmark Summary Strip */}
        <div className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215] sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              2026 study
            </div>
            <div className="mt-1 text-xl font-bold text-zinc-950 tabular-nums dark:text-white">
              {benchmark.summary.totalDomains} domains
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              SaaS, Fintech, Cloud &amp; AI
            </div>
          </div>

          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Hybrid ML-KEM
            </div>
            <div className="mt-1 text-xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              {benchmark.summary.mlkemAdoptionPct}%
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Active on public edge
            </div>
          </div>

          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              CDN-dependent
            </div>
            <div className="mt-1 text-xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
              {benchmark.summary.edgeDependentMlkemPct}%
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {benchmark.summary.classicalOnlyCount} still classical-only
            </div>
          </div>

          <div className="flex items-center lg:justify-end">
            <Link
              href="/benchmark"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:border-emerald-500/50 hover:text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-400"
            >
              View 2026 benchmark
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Recent Live Scans */}
      {recentScans.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
              Recent live checks
            </h2>
            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              Click any domain for full report
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200/80 bg-zinc-50/70 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                    <th className="px-5 py-2.5 font-medium">Domain</th>
                    <th className="px-4 py-2.5 font-medium">Score</th>
                    <th className="px-4 py-2.5 font-medium">Key Exchange</th>
                    <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
                    <th className="px-4 py-2.5 font-medium">Cert Size</th>
                    <th className="px-5 py-2.5 text-right font-medium">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {recentScans.map((scan) => (
                    <tr
                      key={scan.id}
                      className="group transition hover:bg-zinc-50/80 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3">
                        <Link
                          href={`/report/${scan.id}`}
                          className="inline-flex items-center gap-1 font-mono font-medium text-zinc-900 group-hover:text-emerald-600 dark:text-zinc-100 dark:group-hover:text-emerald-400"
                        >
                          {scan.domain}
                          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${gradeBadgeClasses(scan.grade)}`}
                        >
                          {scan.grade} · {scan.score}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-700 dark:text-zinc-300">
                        {scan.tls.negotiatedGroup ?? 'Classical'}
                      </td>
                      <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                        {scan.authEdge.edgeProvider ?? 'Direct origin'}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-600 tabular-nums dark:text-zinc-400">
                        {(scan.tls.totalCertChainBytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-zinc-500 tabular-nums dark:text-zinc-400">
                        {scan.tls.hybridHandshakeMs !== undefined
                          ? `${scan.tls.hybridHandshakeMs} ms`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}

      {/* Scoring Yardstick — 2x2 Calibrated Weight Bars */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
            How the 0–100 yardstick works
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Four weighted measurements mapped to NIST IR 8547, EU NIS2, and India RBI Q-SAFE.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {YARDSTICK_PILLARS.map((p) => (
            <div
              key={p.name}
              className="space-y-2.5 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">{p.name}</h3>
                <span className="font-mono text-xs font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {p.weight} pts
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.min(100, p.weight * 2)}%` }}
                />
              </div>
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{p.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Team & Monitoring Strip */}
      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#121215] sm:p-7">
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-200/80 pb-5 dark:border-zinc-800 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
              Monitor your fleet &amp; ship audit proof
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Free for 2 domains. Starter from $24/mo (₹1,999) · Pro $99/mo (₹8,299).
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/pricing"
              className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              Compare plans
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
            >
              Open dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {TEAM_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-2">
                <Icon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
