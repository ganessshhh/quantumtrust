import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileKey2,
  Info,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { PqcGrade, RiskLevel } from '@quantumtrust/pqc-scanner';
import { ReportActions } from '@/components/ReportActions';
import { getScanReport, isValidReportId } from '@/lib/store';

export const dynamic = 'force-dynamic';

function gradeStyles(grade: PqcGrade): string {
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

  const latencyDelta =
    report.tls.hybridHandshakeMs !== undefined &&
    report.tls.classicalHandshakeMs !== undefined
      ? report.tls.hybridHandshakeMs - report.tls.classicalHandshakeMs
      : null;

  const certBudgetPct = Math.min(
    100,
    Math.round((report.tls.totalCertChainBytes / 15_000) * 100)
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Scan another domain
        </Link>
        <ReportActions domain={report.domain} reportId={report.id} />
      </div>

      {/* Hero Summary Card */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-md bg-slate-800 px-2.5 py-1 font-mono text-xs text-slate-300">
                {report.domain}:{report.port}
              </span>
              {report.authEdge.edgeProvider ? (
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300">
                  Edge: {report.authEdge.edgeProvider}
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

            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              Post-Quantum Readiness Report
            </h1>

            <p className="text-xs font-mono text-slate-400">
              Probed via OpenSSL {report.opensslVersion} · Resolved IP{' '}
              {report.tls.resolvedIp ?? 'N/A'}
            </p>
          </div>

          <div className="flex items-center gap-5">
            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-slate-400">
                PQC Score
              </div>
              <div className="text-3xl font-bold text-white">
                {report.score}
                <span className="text-base font-normal text-slate-500">/100</span>
              </div>
            </div>

            <div
              className={`flex h-20 w-20 items-center justify-center rounded-2xl border text-3xl font-extrabold ${gradeStyles(report.grade)}`}
            >
              {report.grade}
            </div>
          </div>
        </div>
      </section>

      {/* Telemetry Grid */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* 1. Transport & Hybrid KEM */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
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
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">TLS Version</dt>
              <dd className="mt-1 font-mono font-medium text-slate-100">
                {report.tls.protocol ?? 'Unavailable'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Negotiated Group</dt>
              <dd className="mt-1 font-mono font-medium text-emerald-300">
                {report.tls.negotiatedGroup ?? 'None'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Cipher Suite</dt>
              <dd className="mt-1 truncate font-mono text-xs text-slate-200" title={report.tls.cipher}>
                {report.tls.cipher ?? 'N/A'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Hybrid vs Classical Latency</dt>
              <dd className="mt-1 font-mono text-xs text-slate-200">
                {report.tls.hybridHandshakeMs !== undefined
                  ? `${report.tls.hybridHandshakeMs} ms`
                  : 'N/A'}{' '}
                /{' '}
                {report.tls.classicalHandshakeMs !== undefined
                  ? `${report.tls.classicalHandshakeMs} ms`
                  : 'N/A'}
                {latencyDelta !== null
                  ? ` (${latencyDelta >= 0 ? '+' : ''}${latencyDelta} ms)`
                  : ''}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                ClientHello Fragmentation / Middlebox Risk
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ring-1 ${riskBadge(report.tls.fragmentationRisk)}`}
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
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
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
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">CDN / Edge Provider</dt>
              <dd className="mt-1 font-medium text-slate-100">
                {report.authEdge.edgeProvider ?? 'Direct / Unidentified'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Server Header</dt>
              <dd className="mt-1 truncate font-mono text-xs text-slate-200">
                {report.authEdge.serverHeader ?? 'Hidden'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Public OIDC / JWKS</dt>
              <dd className="mt-1 font-mono text-xs text-slate-200">
                {report.authEdge.jwksAlgorithms.length > 0
                  ? report.authEdge.jwksAlgorithms.join(', ')
                  : report.authEdge.oidcDiscovered
                    ? 'OIDC found (no JWKS)'
                    : 'Not exposed at root'}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <dt className="text-xs text-slate-500">Projected ML-DSA-65 JWT</dt>
              <dd className="mt-1 font-mono text-xs text-amber-300">
                ~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} bytes
              </dd>
            </div>
          </dl>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">4 KB Cookie Wall</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${riskBadge(report.authEdge.cookie4KbRisk)}`}
                >
                  {report.authEdge.cookie4KbRisk}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">RFC 6265 browser cap</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">8 KB Header Limit</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${riskBadge(report.authEdge.header8KbRisk)}`}
                >
                  {report.authEdge.header8KbRisk}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">Default Nginx / ALB limit</p>
            </div>
          </div>
        </div>
      </section>

      {/* Certificate Chain */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <FileKey2 className="h-4.5 w-4.5 text-emerald-400" />
            Certificate Chain &amp; PQC Size Budget
          </h2>
          <div className="text-xs font-mono text-slate-300">
            Total chain: {report.tls.totalCertChainBytes.toLocaleString()} / 15,000 bytes ({certBudgetPct}%)
          </div>
        </div>

        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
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
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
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
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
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
    </div>
  );
}
