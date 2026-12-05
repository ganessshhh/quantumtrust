import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Cpu,
  FileCheck2,
  LockKeyhole,
  ShieldAlert,
} from 'lucide-react';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import rawBenchmark from '@/data/benchmark-2026.json';
import { ScanForm } from '@/components/ScanForm';
import type { BenchmarkDataset } from '@/lib/benchmark-types';
import { getRecentScans } from '@/lib/store';

const benchmark = rawBenchmark as unknown as BenchmarkDataset;

export const dynamic = 'force-dynamic';

const METHODOLOGY = [
  {
    icon: LockKeyhole,
    weight: '45 pts',
    title: 'Hybrid ML-KEM transport',
    body: 'Executes live OpenSSL 3.5+ TLS 1.3 handshakes forcing X25519MLKEM768 alongside a classical X25519 baseline.',
  },
  {
    icon: FileCheck2,
    weight: '20 pts',
    title: 'Certificate chain budget',
    body: 'Inspects leaf and intermediate algorithms, expiry windows, and DER chain size against 15 KB PQC handshake limits.',
  },
  {
    icon: Cpu,
    weight: '20 pts',
    title: 'Edge, HSTS & JWT bloat',
    body: 'Detects CDN edge termination, checks OIDC/JWKS keys, and models ML-DSA-65 JWT growth vs 4 KB cookie and 8 KB header walls.',
  },
  {
    icon: ShieldAlert,
    weight: '15 pts',
    title: 'Fragmentation resilience',
    body: 'Measures latency delta and flags firewalls or middleboxes dropping ~1.2 KB multi-packet post-quantum ClientHello handshakes.',
  },
];

function gradeBadgeClasses(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300';
    case 'B':
      return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300';
    case 'C':
      return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300';
    default:
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300';
  }
}

export default async function HomePage() {
  const recentScans = await getRecentScans(8);

  return (
    <div className="space-y-12">
      {/* Clean Hero */}
      <section className="max-w-3xl space-y-5 pt-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
          Live Post-Quantum TLS &amp; Breakage Audit
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl sm:leading-[1.1]">
          Verify post-quantum readiness in seconds, not months.
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-zinc-400">
          Probe any public domain with native OpenSSL 3.5+{' '}
          <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[13px] text-slate-900 dark:bg-zinc-800 dark:text-zinc-200">
            X25519MLKEM768
          </code>
          . Catch middlebox ClientHello drops, edge-vs-origin blind spots, and ML-DSA-65 JWT
          bloat mapped to NIST IR 8547, EU NIS2/DORA, and India RBI Q-SAFE.
        </p>

        <div className="pt-2">
          <ScanForm />
        </div>
      </section>

      {/* 2026 Benchmark Study Callout Strip */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              2026 PQC Readiness Benchmark ({benchmark.summary.totalDomains} SaaS, Fintech &amp; AI
              domains)
            </h2>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              <strong className="text-slate-900 dark:text-zinc-200">
                {benchmark.summary.mlkemAdoptionPct}%
              </strong>{' '}
              negotiate hybrid ML-KEM at the public edge — yet{' '}
              <strong className="text-slate-900 dark:text-zinc-200">
                {benchmark.summary.edgeDependentMlkemPct}%
              </strong>{' '}
              rely solely on a CDN, and{' '}
              <strong className="text-slate-900 dark:text-zinc-200">
                {benchmark.summary.classicalOnlyCount}
              </strong>{' '}
              remain classical-only.
            </p>
          </div>
        </div>

        <Link
          href="/benchmark"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
        >
          Explore benchmark
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>

      {/* Recent Scans — Single Elevated Panel */}
      {recentScans.length > 0 ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-center justify-between border-b border-slate-200/90 px-5 py-3.5 dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Recent live scans
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Compare grades, negotiated TLS groups, edge termination, and cert sizes across domains.
              </p>
            </div>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
              {recentScans.length} saved
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-5 py-2.5 font-medium">Domain</th>
                  <th className="px-4 py-2.5 font-medium">Grade</th>
                  <th className="px-4 py-2.5 font-medium">Negotiated Group</th>
                  <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
                  <th className="px-4 py-2.5 font-medium">Cert Chain</th>
                  <th className="px-5 py-2.5 text-right font-medium">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {recentScans.map((scan) => (
                  <tr
                    key={scan.id}
                    className="group transition hover:bg-slate-50/90 dark:hover:bg-zinc-900/60"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/report/${scan.id}`}
                        className="inline-flex items-center gap-1 font-mono text-sm font-medium text-slate-900 group-hover:text-indigo-700 dark:text-zinc-100 dark:group-hover:text-indigo-300"
                      >
                        <span>{scan.domain}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:text-indigo-600 dark:text-zinc-500 dark:group-hover:text-indigo-300" />
                      </Link>
                      <div className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                        {scan.tls.resolvedIp ?? 'Unresolved'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${gradeBadgeClasses(scan.grade)}`}
                      >
                        <span>{scan.grade}</span>
                        <span className="opacity-75">{scan.score}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          scan.tls.supportsHybridMlKem
                            ? 'text-slate-900 dark:text-zinc-200'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            scan.tls.supportsHybridMlKem ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        {scan.tls.negotiatedGroup ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-zinc-400">
                      {scan.authEdge.edgeProvider ?? 'Direct origin'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums dark:text-zinc-400">
                      {scan.tls.totalCertChainBytes.toLocaleString()} B
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-zinc-400">
                      {scan.tls.hybridHandshakeMs !== undefined
                        ? `${scan.tls.hybridHandshakeMs} ms`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Scoring Methodology — Single Divided Panel */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 px-5 py-3.5 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Transparent 100-point scoring model
          </h2>
          <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
            Zero source code uploaded · Pinned-IP SSRF protection
          </span>
        </div>

        <div className="grid divide-y divide-slate-200/80 dark:divide-zinc-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {METHODOLOGY.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-2.5 p-5">
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                    {item.weight}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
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
