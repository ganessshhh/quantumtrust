import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Cpu,
  FileCheck2,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import { ScanForm } from '@/components/ScanForm';
import { getRecentScans } from '@/lib/store';

export const dynamic = 'force-dynamic';

const PILLARS = [
  {
    icon: LockKeyhole,
    points: '45 pts',
    title: 'Hybrid ML-KEM TLS 1.3',
    description:
      'Forces real OpenSSL 3.5+ X25519MLKEM768 handshakes alongside a classical X25519 baseline to verify active Harvest-Now-Decrypt-Later protection.',
  },
  {
    icon: ShieldAlert,
    points: '15 pts',
    title: 'Middlebox Breakage Risk',
    description:
      'Catches legacy firewalls, WAFs, and load balancers that silently reset or time out on ~1.2 KB multi-packet post-quantum ClientHello messages.',
  },
  {
    icon: Cpu,
    points: '20 pts',
    title: 'ML-DSA JWT Bloat Model',
    description:
      'Probes public OIDC/JWKS keys and models ML-DSA-65 token growth (~4.8 KB) against RFC 6265 4 KB browser cookies and 8 KB Nginx/ALB headers.',
  },
  {
    icon: FileCheck2,
    points: '20 pts',
    title: 'Cert Chain & Compliance',
    description:
      'Audits full DER chain size against 15 KB PQC limits and maps posture to NIST IR 8547, EU NIS2/DORA, and India RBI Q-SAFE / CERT-In.',
  },
];

function gradePillClasses(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    case 'B':
      return 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300';
    case 'C':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    case 'D':
      return 'border-orange-500/40 bg-orange-500/15 text-orange-300';
    default:
      return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
  }
}

export default async function HomePage() {
  const recentScans = await getRecentScans(6);

  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="flex flex-col items-center pt-4 text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
          <Activity className="h-3.5 w-3.5" />
          Live OpenSSL 3.5+ Hybrid PQC Verification
        </div>

        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
          Pass Enterprise Post-Quantum Security Reviews{' '}
          <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
            in minutes, not months.
          </span>
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
          Run a real-time TLS 1.3 <code className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-sm text-emerald-300">X25519MLKEM768</code>{' '}
          handshake against any public endpoint. Uncover edge vs. origin blind spots, middlebox
          fragmentation drops, and ML-DSA JWT token bloat.
        </p>

        <div className="mt-9 flex w-full justify-center">
          <ScanForm />
        </div>

        <div className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/80" />
            Zero source code uploaded
          </span>
          <span>•</span>
          <span>Pinned-IP SSRF &amp; DNS-rebinding protection</span>
          <span>•</span>
          <span>Shareable permalink + SVG badge</span>
        </div>
      </section>

      {/* Recent Scans Comparison Strip */}
      {recentScans.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Recent Live Scans
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Click any report to inspect its 4-pillar score breakdown and raw OpenSSL probe data.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              {recentScans.length} saved locally
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentScans.map((scan) => (
              <Link
                key={scan.id}
                href={`/report/${scan.id}`}
                className="group rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4 transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-sm font-semibold text-white group-hover:text-emerald-300">
                        {scan.domain}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-600 transition group-hover:text-emerald-400" />
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                      {scan.tls.resolvedIp ?? 'N/A'} ·{' '}
                      {scan.authEdge.edgeProvider ?? 'Direct origin'}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${gradePillClasses(scan.grade)}`}
                  >
                    {scan.grade} · {scan.score}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3 font-mono text-[11px]">
                  <span
                    className={
                      scan.tls.supportsHybridMlKem ? 'text-emerald-400' : 'text-amber-400'
                    }
                  >
                    {scan.tls.negotiatedGroup ?? 'No TLS group'}
                  </span>
                  <span className="text-slate-700">|</span>
                  <span className="text-slate-400">
                    {scan.tls.totalCertChainBytes.toLocaleString()} B cert
                  </span>
                  <span className="text-slate-700">|</span>
                  <span className={scan.authEdge.hstsEnabled ? 'text-slate-400' : 'text-amber-300/90'}>
                    {scan.authEdge.hstsEnabled ? 'HSTS' : 'No HSTS'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* 4-Pillar Scoring Architecture */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Transparent 100-Point Scoring Model
          </h2>
          <span className="font-mono text-xs text-slate-500">4 Deterministic Pillars</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-slate-800/80 bg-slate-900/55 p-5 transition hover:border-slate-700"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/25">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span className="rounded-md bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-300">
                    {pillar.points}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-100">{pillar.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
