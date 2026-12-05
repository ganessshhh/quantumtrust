import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Cpu,
  FileCheck2,
  FileText,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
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
    index: '01',
    icon: LockKeyhole,
    weight: '45 pts',
    title: 'Hybrid ML-KEM transport',
    body: 'Executes live OpenSSL 3.5+ TLS 1.3 handshakes forcing X25519MLKEM768 alongside a classical X25519 baseline.',
  },
  {
    index: '02',
    icon: FileCheck2,
    weight: '20 pts',
    title: 'Certificate chain budget',
    body: 'Inspects leaf and intermediate algorithms, expiry windows, and DER chain size against 15 KB PQC handshake limits.',
  },
  {
    index: '03',
    icon: Cpu,
    weight: '20 pts',
    title: 'Edge, HSTS & JWT bloat',
    body: 'Detects CDN edge termination, checks OIDC/JWKS keys, and models ML-DSA-65 JWT growth vs 4 KB cookie and 8 KB header walls.',
  },
  {
    index: '04',
    icon: ShieldAlert,
    weight: '15 pts',
    title: 'Fragmentation resilience',
    body: 'Measures latency delta and flags firewalls or middleboxes dropping ~1.2 KB multi-packet post-quantum ClientHello handshakes.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: 'Step 01',
    icon: ShieldCheck,
    title: 'Verify live endpoints in 3 seconds',
    body: 'Run a real dual-handshake TLS 1.3 probe from OpenSSL 3.5+ with zero agents, zero credentials, and zero source code uploaded.',
  },
  {
    step: 'Step 02',
    icon: Activity,
    title: 'Automate daily drift alerts',
    body: 'Track up to 25–100 production domains on a daily schedule with score sparklines and instant Email, Slack, or Discord regression alerts.',
  },
  {
    step: 'Step 03',
    icon: FileText,
    title: 'Ship PDF Audit Packs & Trust Centers',
    body: 'Export boardroom Executive PDF Certificates, CycloneDX 1.6 CBOMs, pre-filled RFP CSVs, and publish a live /trust/company page.',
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
    <div className="space-y-14">
      {/* Elevated Architectural Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white px-6 py-10 shadow-xs dark:border-zinc-800 dark:bg-[#111114] sm:px-10 sm:py-14">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0" aria-hidden="true" />

        <div className="relative max-w-3xl space-y-6">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-xs font-medium text-slate-700 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-semibold text-slate-950 dark:text-white">Pyss</span>
            <span className="text-slate-300 dark:text-zinc-700">·</span>
            <span>Post-quantum Yardstick for Security Status</span>
          </div>

          <h1 className="text-3xl font-bold tracking-[-0.03em] text-slate-950 dark:text-white sm:text-5xl sm:leading-[1.08]">
            Measure post-quantum readiness with live cryptographic truth.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-zinc-400">
            Probe any public domain with native OpenSSL 3.5+{' '}
            <code className="rounded-md border border-slate-200/80 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[13px] text-slate-900 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-100">
              X25519MLKEM768
            </code>
            . Catch middlebox ClientHello drops, edge-vs-origin blind spots, and ML-DSA-65 JWT
            bloat — mapped to NIST IR 8547, EU NIS2/DORA, and India RBI Q-SAFE.
          </p>

          <div className="pt-1">
            <ScanForm />
          </div>
        </div>

        {/* Benchmark Evidence Bar inside Hero Footer */}
        <div className="relative mt-10 grid gap-4 border-t border-slate-200/80 pt-6 dark:border-zinc-800 sm:grid-cols-3 lg:grid-cols-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              2026 Benchmark Fleet
            </div>
            <div className="mt-1 text-xl font-bold text-slate-950 tabular-nums dark:text-white">
              {benchmark.summary.totalDomains} domains
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              SaaS, Fintech, Cloud &amp; AI
            </div>
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Edge ML-KEM Adoption
            </div>
            <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {benchmark.summary.mlkemAdoptionPct}%
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              Negotiating hybrid TLS 1.3
            </div>
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              CDN-Only Blind Spot
            </div>
            <div className="mt-1 text-xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
              {benchmark.summary.edgeDependentMlkemPct}%
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              {benchmark.summary.classicalOnlyCount} still classical-only
            </div>
          </div>
          <div className="flex items-center sm:col-span-3 lg:col-span-1 lg:justify-end">
            <Link
              href="/benchmark"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
            >
              <BarChart3 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              Explore benchmark
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Recent Scans — Clean Data Panel */}
      {recentScans.length > 0 ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4 dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Recent live verifications
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Real-time Pyss measurements across public TLS 1.3 endpoints.
              </p>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              {recentScans.length} latest
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-6 py-2.5 font-medium">Domain</th>
                  <th className="px-4 py-2.5 font-medium">Grade</th>
                  <th className="px-4 py-2.5 font-medium">Negotiated Group</th>
                  <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
                  <th className="px-4 py-2.5 font-medium">Cert Chain</th>
                  <th className="px-6 py-2.5 text-right font-medium">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {recentScans.map((scan) => (
                  <tr
                    key={scan.id}
                    className="group transition hover:bg-slate-50/90 dark:hover:bg-zinc-900/60"
                  >
                    <td className="px-6 py-3.5">
                      <Link
                        href={`/report/${scan.id}`}
                        className="inline-flex items-center gap-1 font-mono text-sm font-medium text-slate-900 group-hover:text-indigo-700 dark:text-zinc-100 dark:group-hover:text-indigo-300"
                      >
                        <span>{scan.domain}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:text-zinc-500 dark:group-hover:text-indigo-300" />
                      </Link>
                      <div className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                        {scan.tls.resolvedIp ?? 'Unresolved'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${gradeBadgeClasses(scan.grade)}`}
                      >
                        <span>{scan.grade}</span>
                        <span className="opacity-75">{scan.score}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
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
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-zinc-400">
                      {scan.authEdge.edgeProvider ?? 'Direct origin'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums dark:text-zinc-400">
                      {scan.tls.totalCertChainBytes.toLocaleString()} B
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-zinc-400">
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

      {/* Scoring Yardstick — 4-Pillar Divided Panel */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-6 py-4 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
              The Pyss 100-point yardstick
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Deterministic, reproducible scoring across transport, certificates, auth edge, and
              middlebox fragmentation.
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
            Zero source code uploaded · Pinned-IP SSRF guard
          </span>
        </div>

        <div className="grid divide-y divide-slate-200/80 dark:divide-zinc-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {METHODOLOGY.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-3 p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-indigo-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-indigo-400">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-slate-400 dark:text-zinc-600">{item.index}</span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {item.weight}
                    </span>
                  </div>
                </div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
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

      {/* Enterprise Workflow Strip */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-6 dark:border-zinc-800 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Built for Security &amp; Engineering Teams
            </span>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              From 3-second check to audit-ready enterprise evidence
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/pricing"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              View pricing ($99/mo Pro)
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="space-y-2.5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  <Icon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  {item.step}
                </div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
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
