import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cloud,
  FileCode2,
  FileKey2,
  Info,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { evaluateScan } from '@quantumtrust/pqc-scanner';
import type { RiskLevel, ScorePillars } from '@quantumtrust/pqc-scanner';
import { ReportActions } from '@/components/ReportActions';
import { ScanForm } from '@/components/ScanForm';
import { ScoreRing } from '@/components/ScoreRing';
import { getScanReport, isValidReportId } from '@/lib/store';

export const dynamic = 'force-dynamic';

function riskBadge(risk: RiskLevel): string {
  switch (risk) {
    case 'low':
      return 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30';
    case 'medium':
      return 'bg-amber-500/15 text-amber-300 ring-amber-500/30';
    case 'high':
      return 'bg-rose-500/15 text-rose-300 ring-rose-500/30';
    default:
      return 'bg-slate-800 text-slate-400 ring-slate-700';
  }
}

function frameworkStatusBadge(status: 'on_track' | 'action_needed' | 'at_risk'): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'on_track':
      return {
        label: 'On Track',
        classes: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
      };
    case 'action_needed':
      return {
        label: 'Action Needed',
        classes: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
      };
    default:
      return {
        label: 'At Risk',
        classes: 'bg-rose-500/15 text-rose-300 ring-rose-500/30',
      };
  }
}

function pillarBarColor(score: number, max: number): string {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.85) return 'bg-emerald-400';
  if (ratio >= 0.6) return 'bg-cyan-400';
  if (ratio >= 0.4) return 'bg-amber-400';
  return 'bg-rose-400';
}

export default async function ReportPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  if (!isValidReportId(id)) {
    notFound();
  }

  const report = await getScanReport(id);
  if (!report) {
    notFound();
  }

  // Backward-compatible pillar calculation for scans saved before pillars field existed
  const pillars: ScorePillars =
    report.pillars ?? evaluateScan(report.tls, report.authEdge).pillars;

  const latencyDelta =
    report.tls.hybridHandshakeMs !== undefined &&
    report.tls.classicalHandshakeMs !== undefined
      ? report.tls.hybridHandshakeMs - report.tls.classicalHandshakeMs
      : null;

  const maxLatency = Math.max(
    report.tls.hybridHandshakeMs ?? 0,
    report.tls.classicalHandshakeMs ?? 0,
    1
  );

  const certBudgetPct = Math.min(
    100,
    Math.round((report.tls.totalCertChainBytes / 15_000) * 100)
  );

  // Scale JWT size comparison against 8,192-byte Nginx/ALB header limit
  const classicalJwtPct = Math.round((620 / 8192) * 100);
  const mlDsaJwtPct = Math.min(
    100,
    Math.round((report.authEdge.projectedMlDsa65JwtBytes / 8192) * 100)
  );

  const pillarRows = [
    { key: 'Transport & ML-KEM', data: pillars.transport },
    { key: 'Certificate Hygiene', data: pillars.certificates },
    { key: 'Auth, Edge & HSTS', data: pillars.authEdge },
    { key: 'Breakage Resilience', data: pillars.breakage },
  ];

  return (
    <div className="space-y-7">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All scans
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <ScanForm compact />
          <ReportActions domain={report.domain} reportId={report.id} />
        </div>
      </div>

      {/* Hero Summary Card + 4-Pillar Breakdown */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-xl shadow-black/30">
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 md:flex-row md:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1 font-mono text-xs font-semibold text-white">
                {report.domain}:{report.port}
              </span>
              {report.authEdge.edgeProvider ? (
                <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300">
                  <Cloud className="h-3.5 w-3.5" />
                  Edge: {report.authEdge.edgeProvider}
                </span>
              ) : (
                <span className="rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300">
                  Direct Origin
                </span>
              )}
              {report.authEdge.httpStatus ? (
                <span className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1 font-mono text-[11px] text-slate-400">
                  HTTP {report.authEdge.httpStatus}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                {new Date(report.scannedAt).toLocaleString('en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Post-Quantum Readiness Report
              </h1>
              <p className="mt-1 font-mono text-xs text-slate-400">
                Live probe via OpenSSL {report.opensslVersion} · Target IP{' '}
                <span className="text-slate-200">{report.tls.resolvedIp ?? 'N/A'}</span>
                {report.authEdge.redirectLocation ? (
                  <span className="text-amber-300/90">
                    {' '}
                    · Redirects to {report.authEdge.redirectLocation}
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          <ScoreRing score={report.score} grade={report.grade} />
        </div>

        {/* 4-Pillar Score Breakdown */}
        <div className="grid gap-4 border-t border-slate-800/90 bg-slate-950/60 p-5 sm:grid-cols-2 lg:grid-cols-4 sm:px-8">
          {pillarRows.map((row) => {
            const pct = Math.round((row.data.score / row.data.max) * 100);
            return (
              <div key={row.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-300">{row.key}</span>
                  <span className="font-mono font-semibold text-white">
                    {row.data.score}
                    <span className="text-slate-500">/{row.data.max}</span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${pillarBarColor(row.data.score, row.data.max)}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="truncate font-mono text-[11px] text-slate-500" title={row.data.note}>
                  {row.data.note}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Edge-Termination Scope Callout */}
      {report.authEdge.edgeProvider && report.tls.supportsHybridMlKem ? (
        <section className="flex items-start gap-3 rounded-2xl border border-cyan-500/25 bg-cyan-950/25 px-5 py-4">
          <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
          <div className="text-xs leading-relaxed text-cyan-100/90">
            <span className="font-semibold text-cyan-300">
              Edge-Terminated PQC Detected ({report.authEdge.edgeProvider}):{' '}
            </span>
            {report.authEdge.edgeProvider} automatically negotiates{' '}
            <code className="rounded bg-cyan-950 px-1 py-0.5 font-mono text-cyan-200">
              {report.tls.negotiatedGroup}
            </code>{' '}
            for client-to-edge connections — which is why domains hosted on the same edge share
            similar transport scores. For full enterprise RFP compliance, also verify{' '}
            <strong>edge-to-origin TLS</strong>, <strong>JWT/session signing keys</strong>, and{' '}
            <strong>internal database schemas</strong>.
          </div>
        </section>
      ) : null}

      {/* Telemetry Grid */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* 1. Transport & Hybrid KEM */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/65 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Lock className="h-4.5 w-4.5 text-emerald-400" />
              Transport &amp; Hybrid ML-KEM
            </h2>
            {report.tls.supportsHybridMlKem ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
                <CheckCircle2 className="h-3.5 w-3.5" />
                ML-KEM Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30">
                <XCircle className="h-3.5 w-3.5" />
                Classical Only
              </span>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
              <dt className="text-[11px] text-slate-500">TLS Protocol</dt>
              <dd className="mt-1 font-mono font-semibold text-slate-100">
                {report.tls.protocol ?? 'Unavailable'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
              <dt className="text-[11px] text-slate-500">Negotiated Group</dt>
              <dd
                className={`mt-1 font-mono font-semibold ${
                  report.tls.supportsHybridMlKem ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {report.tls.negotiatedGroup ?? 'None'}
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
              <dt className="text-[11px] text-slate-500">Cipher Suite</dt>
              <dd className="mt-1 truncate font-mono text-xs text-slate-200" title={report.tls.cipher}>
                {report.tls.cipher ?? 'N/A'}
              </dd>
            </div>
          </dl>

          {/* Visual Latency Comparison */}
          <div className="mt-4 space-y-2.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Handshake Latency Comparison</span>
              {latencyDelta !== null ? (
                <span className="font-mono text-[11px] text-slate-400">
                  Delta: {latencyDelta >= 0 ? '+' : ''}
                  {latencyDelta} ms
                </span>
              ) : null}
            </div>
            <div className="space-y-2 font-mono text-[11px]">
              <div>
                <div className="mb-1 flex justify-between text-slate-400">
                  <span>Hybrid PQC ClientHello</span>
                  <span className="text-emerald-300">
                    {report.tls.hybridHandshakeMs !== undefined
                      ? `${report.tls.hybridHandshakeMs} ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{
                      width: `${Math.round(((report.tls.hybridHandshakeMs ?? 0) / maxLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-400">
                  <span>Classical X25519 Baseline</span>
                  <span className="text-cyan-300">
                    {report.tls.classicalHandshakeMs !== undefined
                      ? `${report.tls.classicalHandshakeMs} ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-400"
                    style={{
                      width: `${Math.round(((report.tls.classicalHandshakeMs ?? 0) / maxLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                ClientHello Fragmentation / Middlebox Risk
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${riskBadge(report.tls.fragmentationRisk)}`}
              >
                {report.tls.fragmentationRisk}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {report.tls.fragmentationNote}
            </p>
          </div>
        </div>

        {/* 2. Auth, Edge & ML-DSA Bloat */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/65 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <KeyRound className="h-4.5 w-4.5 text-cyan-400" />
              Edge, Auth &amp; ML-DSA Token Bloat
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
                report.authEdge.hstsEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
              }`}
            >
              HSTS: {report.authEdge.hstsEnabled ? 'Enabled' : 'Missing'}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
              <dt className="text-[11px] text-slate-500">CDN / Edge Provider</dt>
              <dd className="mt-1 font-medium text-slate-100">
                {report.authEdge.edgeProvider ?? 'Direct / Unidentified'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
              <dt className="text-[11px] text-slate-500">Server Header</dt>
              <dd className="mt-1 truncate font-mono text-xs text-slate-200">
                {report.authEdge.serverHeader ?? 'Hidden'}
              </dd>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
              <dt className="text-[11px] text-slate-500">Public OIDC / JWKS Signing Keys</dt>
              <dd className="mt-1 font-mono text-xs text-slate-200">
                {report.authEdge.jwksAlgorithms.length > 0
                  ? report.authEdge.jwksAlgorithms.join(', ')
                  : report.authEdge.oidcDiscovered
                    ? `OIDC issuer discovered (${report.authEdge.oidcIssuer ?? 'unknown'})`
                    : 'No public OIDC / JWKS exposed at root'}
              </dd>
            </div>
          </dl>

          {/* Visual ML-DSA-65 JWT Bloat Meter */}
          <div className="mt-4 space-y-2.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                Projected Token Size vs. Infrastructure Walls
              </span>
              <span className="font-mono text-[11px] text-amber-300">
                ~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} B
              </span>
            </div>
            <div className="space-y-2 font-mono text-[11px]">
              <div>
                <div className="mb-1 flex justify-between text-slate-400">
                  <span>Classical JWT (RS256 / ES256)</span>
                  <span>~620 B</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-slate-400"
                    style={{ width: `${classicalJwtPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-400">
                  <span>Post-Quantum JWT (ML-DSA-65)</span>
                  <span className="text-amber-300">
                    ~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} B
                  </span>
                </div>
                <div className="relative h-2 w-full rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-400"
                    style={{ width: `${mlDsaJwtPct}%` }}
                  />
                  {/* 4 KB RFC 6265 Cookie Wall marker at 50% of 8 KB */}
                  <div
                    className="absolute top-0 h-2 w-0.5 bg-rose-400"
                    style={{ left: '50%' }}
                    title="4 KB RFC 6265 Cookie Limit"
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                  <span>0 B</span>
                  <span className="text-rose-400">▲ 4 KB Cookie Wall</span>
                  <span>8 KB Nginx/ALB</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">4 KB Cookie Risk</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${riskBadge(report.authEdge.cookie4KbRisk)}`}
                >
                  {report.authEdge.cookie4KbRisk}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">8 KB Header Risk</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${riskBadge(report.authEdge.header8KbRisk)}`}
                >
                  {report.authEdge.header8KbRisk}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Certificate Chain */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/65 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <FileKey2 className="h-4.5 w-4.5 text-emerald-400" />
            Certificate Chain &amp; PQC Size Budget
          </h2>
          <div className="font-mono text-xs text-slate-300">
            Total chain: {report.tls.totalCertChainBytes.toLocaleString()} / 15,000 B ({certBudgetPct}%)
          </div>
        </div>

        <div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full ${
              certBudgetPct > 85
                ? 'bg-rose-500'
                : certBudgetPct > 65
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
            style={{ width: `${certBudgetPct}%` }}
          />
        </div>

        {report.tls.certificateChain.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4 font-medium">Subject</th>
                  <th className="py-2 pr-4 font-medium">Issuer</th>
                  <th className="py-2 pr-4 font-medium">Algorithm</th>
                  <th className="py-2 pr-4 font-medium">Expiry</th>
                  <th className="py-2 pr-4 font-medium">DER Size</th>
                  <th className="py-2 font-medium">PQC Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {report.tls.certificateChain.map((cert, idx) => (
                  <tr key={`${cert.subject}-${idx}`} className="text-slate-200">
                    <td className="py-2.5 pr-4 font-mono">{cert.subject}</td>
                    <td className="py-2.5 pr-4 text-slate-400">{cert.issuer}</td>
                    <td className="py-2.5 pr-4 font-mono">{cert.algorithm}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {cert.daysRemaining !== undefined ? (
                        <span
                          className={
                            cert.daysRemaining < 15
                              ? 'text-rose-400'
                              : cert.daysRemaining < 45
                                ? 'text-amber-300'
                                : 'text-slate-300'
                          }
                        >
                          {cert.daysRemaining}d left
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-300">
                      {cert.sizeBytes.toLocaleString()} B
                    </td>
                    <td className="py-2.5">
                      {cert.isQuantumSafe ? (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300">
                          Quantum-Safe
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                          Classical WebPKI
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            No verified certificate chain available for this target.
          </p>
        )}
      </section>

      {/* Regulatory Readiness */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <ShieldCheck className="h-4.5 w-4.5 text-emerald-400" />
          Regulatory &amp; Procurement Readiness Mapping
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {report.frameworks.map((fw) => {
            const badge = frameworkStatusBadge(fw.status);
            return (
              <div
                key={fw.framework}
                className="rounded-2xl border border-slate-800 bg-slate-900/65 p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{fw.framework}</h3>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  Milestone: {fw.nextMilestone}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {fw.summary}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Prioritized Recommendations */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <Server className="h-4.5 w-4.5 text-cyan-400" />
          Prioritized Remediation Actions
        </h2>
        {report.recommendations.length === 0 ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-5 text-sm text-emerald-200">
            No urgent external PQC transport issues detected. Next step: generate a CycloneDX 1.6
            CBOM covering internal services, JWT stores, and database schemas.
          </div>
        ) : (
          <div className="space-y-3">
            {report.recommendations.map((rec) => (
              <div
                key={rec.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/65 p-5"
              >
                <div className="flex items-start gap-3">
                  {rec.severity === 'critical' ? (
                    <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-400" />
                  ) : rec.severity === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-400" />
                  ) : (
                    <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-cyan-400" />
                  )}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{rec.title}</h3>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-400">
                        {rec.layer}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">{rec.detail}</p>
                    <p className="rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs text-emerald-300/90">
                      <span className="font-semibold text-emerald-400">Remediation: </span>
                      {rec.remediation}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Collapsible Raw Live Probe Telemetry */}
      <details className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5">
        <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white">
          <FileCode2 className="h-4 w-4 text-slate-400" />
          Inspect Raw Live Probe JSON (OpenSSL {report.opensslVersion})
        </summary>
        <pre className="mt-4 max-h-96 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
          {JSON.stringify(report, null, 2)}
        </pre>
      </details>
    </div>
  );
}
