import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import rawBenchmark from '@/data/benchmark-2026.json';
import { ScanForm } from '@/components/ScanForm';
import type { BenchmarkDataset } from '@/lib/benchmark-types';
import { getRecentScans } from '@/lib/store';

const benchmark = rawBenchmark as unknown as BenchmarkDataset;

export const dynamic = 'force-dynamic';

const CHECK_ROWS = [
  {
    level: 'CRITICAL',
    levelClass:
      'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400',
    title: 'Classical-only TLS',
    detail: 'Endpoints still stuck on X25519/RSA without hybrid ML-KEM.',
    weight: '45 pts',
  },
  {
    level: 'HIGH',
    levelClass:
      'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
    title: 'ClientHello drops',
    detail: 'Firewalls or middleboxes rejecting larger post-quantum handshakes.',
    weight: '15 pts',
  },
  {
    level: 'MEDIUM',
    levelClass:
      'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
    title: 'Cert & JWT size bloat',
    detail: 'Certificate chains over 14 KB and OIDC tokens that break 4 KB cookies.',
    weight: '40 pts',
  },
  {
    level: 'INFO',
    levelClass:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    title: 'CDN-only blind spots',
    detail: 'Flags when your edge supports ML-KEM while your origin is still unverified.',
    weight: 'Edge vs Origin',
  },
];

const HOW_STEPS = [
  {
    num: '01',
    title: 'Run a live probe',
    body: 'Enter any domain. Pyss runs a real OpenSSL 3.5+ handshake in 3 seconds — no agents, no login.',
  },
  {
    num: '02',
    title: 'Catch drift automatically',
    body: 'Schedule daily checks across your domains and get alerted in Email, Slack, or Discord if a grade drops.',
  },
  {
    num: '03',
    title: 'Hand over clean proof',
    body: 'Export a PDF certificate, CycloneDX CBOM, or publish a live /trust/company page for security reviews.',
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

function CornerBrackets() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-1.5 -top-1.5 h-3.5 w-3.5 border-l border-t border-slate-400/50 dark:border-slate-600"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1.5 -top-1.5 h-3.5 w-3.5 border-r border-t border-slate-400/50 dark:border-slate-600"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 border-b border-l border-slate-400/50 dark:border-slate-600"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 border-b border-r border-slate-400/50 dark:border-slate-600"
      />
    </>
  );
}

export default async function HomePage() {
  const recentScans = await getRecentScans(6);

  return (
    <div className="space-y-20">
      {/* HERO: Asymmetric 2-column editorial layout */}
      <section className="grid items-center gap-12 pt-4 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-6 lg:col-span-6">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#5b73e8] dark:text-[#7c8df0]">
            Post-quantum Yardstick for Security Status
          </div>

          <h1 className="text-4xl font-bold tracking-[-0.035em] text-slate-950 dark:text-white sm:text-5xl sm:leading-[1.06]">
            See which domains will{' '}
            <span className="text-[#5b73e8] dark:text-[#7c8df0]">break</span> after quantum.
          </h1>

          <p className="max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            Pyss probes live TLS 1.3 endpoints for hybrid ML-KEM, catches cert and JWT size bloat,
            and gives you an audit-ready score from 0 to 100.
          </p>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <a
              href="#scan"
              className="inline-flex items-center gap-2 rounded-lg bg-[#5b73e8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4c64da]"
            >
              Scan a domain
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/benchmark"
              className="text-sm font-medium text-[#5b73e8] transition hover:underline dark:text-[#7c8df0]"
            >
              2026 benchmark ({benchmark.summary.totalDomains} sites) &rsaquo;
            </Link>
          </div>
        </div>

        {/* Right: Reticle-bracketed live probe terminal preview */}
        <div className="lg:col-span-6">
          <div className="relative">
            <CornerBrackets />
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#0f141e] text-slate-200 shadow-lg dark:border-[#1e2636] dark:bg-[#111622]">
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-600/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-600/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-600/80" />
                <span className="ml-2 font-mono text-[11px] text-slate-400">
                  pyss — live tls probe
                </span>
              </div>

              <div className="space-y-4 p-5 font-mono text-xs leading-relaxed">
                <div className="space-y-1">
                  <div>
                    <span className="text-[#7c8df0]">$</span>{' '}
                    <span className="text-slate-100">pyss probe api.acme.com</span>
                  </div>
                  <div className="text-slate-500">
                    openssl 3.5.9 · dual handshake · 24 ms
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                  <span className="text-slate-400">READINESS SCORE</span>
                  <span className="font-bold text-emerald-400">96/100</span>
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-400">
                    GRADE A+
                  </span>
                </div>

                <div className="overflow-x-auto border-y border-white/10 py-3">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="text-slate-500">
                        <th className="pb-1.5 font-normal">LAYER</th>
                        <th className="pb-1.5 font-normal">OBSERVED</th>
                        <th className="pb-1.5 text-right font-normal">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-300">
                      <tr>
                        <td className="py-1">tls 1.3</td>
                        <td className="py-1 text-slate-100">X25519MLKEM768</td>
                        <td className="py-1 text-right font-semibold text-emerald-400">PASS</td>
                      </tr>
                      <tr>
                        <td className="py-1">cert chain</td>
                        <td className="py-1">4.1 KB (ECDSA)</td>
                        <td className="py-1 text-right font-semibold text-emerald-400">LOW</td>
                      </tr>
                      <tr>
                        <td className="py-1">oidc / jwt</td>
                        <td className="py-1">RS256 (~4.8 KB PQC)</td>
                        <td className="py-1 text-right font-semibold text-amber-400">MEDIUM</td>
                      </tr>
                      <tr>
                        <td className="py-1">middlebox</td>
                        <td className="py-1">+3 ms hybrid delta</td>
                        <td className="py-1 text-right font-semibold text-emerald-400">PASS</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="text-[11px] text-[#7c8df0]">
                  &rarr; NIST IR 8547 / FIPS 203 verified · CBOM ready
                </div>
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-right font-mono text-[10px] text-slate-400 dark:text-slate-500">
            Sample probe output
          </p>
        </div>
      </section>

      <div className="section-divider" />

      {/* 01 / SCAN */}
      <section id="scan" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#5b73e8] dark:text-[#7c8df0]">
              01 / SCAN
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Check any public domain now
            </h2>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:border-[#1e2636] dark:bg-[#111622] dark:text-slate-400">
            No account needed
          </span>
        </div>

        <div className="relative">
          <CornerBrackets />
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#1e2636] dark:bg-[#111622] sm:p-6">
            <ScanForm />
          </div>
        </div>
      </section>

      <div className="section-divider" />

      {/* 02 / WHAT IT FLAGS */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#5b73e8] dark:text-[#7c8df0]">
            02 / WHAT IT FLAGS
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Four checks, one 0–100 score
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Real network handshakes — not guesswork or questionnaires.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200/80 dark:border-[#1e2636] dark:bg-[#111622] dark:divide-[#1e2636]">
          {CHECK_ROWS.map((row) => (
            <div
              key={row.title}
              className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`w-20 rounded border py-0.5 text-center font-mono text-[10px] font-semibold ${row.levelClass}`}
                >
                  {row.level}
                </span>
                <span className="text-sm font-semibold text-slate-950 dark:text-white">
                  {row.title}
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400">{row.detail}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                {row.weight}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 03 / RECENT LIVE SCANS & BENCHMARK */}
      {recentScans.length > 0 ? (
        <>
          <div className="section-divider" />
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#5b73e8] dark:text-[#7c8df0]">
                  03 / LIVE RESULTS
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Recent scans
                </h2>
              </div>
              <Link
                href="/benchmark"
                className="font-mono text-xs text-[#5b73e8] hover:underline dark:text-[#7c8df0]"
              >
                2026 study: {benchmark.summary.mlkemAdoptionPct}% ML-KEM across{' '}
                {benchmark.summary.totalDomains} domains &rsaquo;
              </Link>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1e2636] dark:bg-[#111622]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-[#1e2636] dark:bg-[#0d1117]/60 dark:text-slate-400">
                      <th className="px-5 py-2.5 font-medium">Domain</th>
                      <th className="px-4 py-2.5 font-medium">Grade</th>
                      <th className="px-4 py-2.5 font-medium">Key Exchange</th>
                      <th className="px-4 py-2.5 font-medium">Edge</th>
                      <th className="px-5 py-2.5 text-right font-medium">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1e2636]">
                    {recentScans.map((scan) => (
                      <tr
                        key={scan.id}
                        className="group transition hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-3">
                          <Link
                            href={`/report/${scan.id}`}
                            className="inline-flex items-center gap-1 font-mono font-medium text-slate-900 group-hover:text-[#5b73e8] dark:text-slate-100 dark:group-hover:text-[#7c8df0]"
                          >
                            {scan.domain}
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${gradeBadgeClasses(scan.grade)}`}
                          >
                            {scan.grade} · {scan.score}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                          {scan.tls.negotiatedGroup ?? 'Classical'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          {scan.authEdge.edgeProvider ?? 'Direct origin'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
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
        </>
      ) : null}

      <div className="section-divider" />

      {/* 04 / HOW IT WORKS */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#5b73e8] dark:text-[#7c8df0]">
            04 / HOW IT WORKS
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            From one scan to ongoing monitoring
          </h2>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200/80 dark:border-[#1e2636] dark:bg-[#111622] dark:divide-[#1e2636]">
          {HOW_STEPS.map((item) => (
            <div key={item.num} className="flex items-start gap-4 px-5 py-4">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#5b73e8]/40 bg-[#5b73e8]/10 font-mono text-[11px] font-semibold text-[#5b73e8] dark:text-[#7c8df0]">
                {item.num}
              </span>
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.body}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Clean closing CTA */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5 dark:border-[#1e2636] dark:bg-[#111622] sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-slate-950 dark:text-white">
              Free to start. Upgrade only when you need monitoring.
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Pro starts at $99/mo (₹8,299) with daily alerts, PDF reports, and a live Trust Page.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/pricing"
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-[#1e2636] dark:text-slate-200 dark:hover:bg-white/5"
            >
              Compare plans
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg bg-[#5b73e8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#4c64da]"
            >
              Open dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
