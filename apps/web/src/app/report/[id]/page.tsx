import Link from 'next/link';
import { notFound } from 'next/navigation';
import { evaluateScan } from '@quantumtrust/pqc-scanner';
import type { PqcGrade, RiskLevel, ScorePillars } from '@quantumtrust/pqc-scanner';
import { ReportActions } from '@/components/ReportActions';
import { ScanForm } from '@/components/ScanForm';
import { getScanReport, isValidReportId } from '@/lib/store';

export const dynamic = 'force-dynamic';

function gradeColor(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'text-emerald-700';
    case 'B':
      return 'text-sky-700';
    case 'C':
      return 'text-amber-700';
    default:
      return 'text-red-700';
  }
}

function riskTextColor(risk: RiskLevel): string {
  switch (risk) {
    case 'low':
      return 'text-emerald-700';
    case 'medium':
      return 'text-amber-700';
    case 'high':
      return 'text-red-700';
    default:
      return 'text-zinc-500';
  }
}

function frameworkStatusStyle(status: 'on_track' | 'action_needed' | 'at_risk'): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'on_track':
      return { label: 'On track', className: 'text-emerald-700' };
    case 'action_needed':
      return { label: 'Action needed', className: 'text-amber-700' };
    default:
      return { label: 'At risk', className: 'text-red-700' };
  }
}

function barFillClass(score: number, max: number): string {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.85) return 'bg-emerald-600';
  if (ratio >= 0.6) return 'bg-zinc-900';
  if (ratio >= 0.4) return 'bg-amber-600';
  return 'bg-red-600';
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

  const classicalJwtPct = Math.round((620 / 8192) * 100);
  const mlDsaJwtPct = Math.min(
    100,
    Math.round((report.authEdge.projectedMlDsa65JwtBytes / 8192) * 100)
  );

  const pillarRows = [
    { label: 'Transport & ML-KEM', data: pillars.transport },
    { label: 'Certificate Hygiene', data: pillars.certificates },
    { label: 'Auth, Edge & HSTS', data: pillars.authEdge },
    { label: 'Breakage Resilience', data: pillars.breakage },
  ];

  return (
    <div className="space-y-12">
      {/* Top navigation & quick rescan */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div className="flex items-center gap-4 text-xs">
          <Link
            href="/"
            className="font-medium text-zinc-500 underline-offset-4 transition hover:text-zinc-950 hover:underline"
          >
            ← All scans
          </Link>
          <span className="text-zinc-300">|</span>
          <ReportActions domain={report.domain} reportId={report.id} />
        </div>
        <ScanForm compact />
      </div>

      {/* Report Masthead — flat editorial layout */}
      <section className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <div className="space-y-2.5">
          <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">
            Post-Quantum Readiness Audit
          </p>
          <h1 className="font-mono text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            {report.domain}
            {report.port !== 443 ? (
              <span className="text-zinc-400">:{report.port}</span>
            ) : null}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-zinc-500">
            <span>IP {report.tls.resolvedIp ?? 'N/A'}</span>
            <span>·</span>
            <span>{report.authEdge.edgeProvider ?? 'Direct origin'}</span>
            {report.authEdge.httpStatus ? (
              <>
                <span>·</span>
                <span>HTTP {report.authEdge.httpStatus}</span>
              </>
            ) : null}
            <span>·</span>
            <span>OpenSSL {report.opensslVersion}</span>
            <span>·</span>
            <span>
              {new Date(report.scannedAt).toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </div>
          {report.authEdge.redirectLocation ? (
            <p className="font-mono text-xs text-amber-700">
              Root redirected to {report.authEdge.redirectLocation} (probe does not follow redirects)
            </p>
          ) : null}
        </div>

        <div className="flex items-baseline gap-4 border-t border-zinc-200 pt-4 md:border-t-0 md:pt-0">
          <span
            className={`text-6xl font-bold leading-none tracking-tight tabular-nums ${gradeColor(report.grade)}`}
          >
            {report.grade}
          </span>
          <div className="font-mono">
            <div className="text-xl font-semibold text-zinc-950 tabular-nums">
              {report.score}
              <span className="text-sm font-normal text-zinc-400"> / 100</span>
            </div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">
              Overall score
            </div>
          </div>
        </div>
      </section>

      {/* 4-Pillar Scoreboard Strip — flat hairline columns */}
      <section className="grid gap-6 border-y border-zinc-200 py-6 sm:grid-cols-2 lg:grid-cols-4">
        {pillarRows.map((row) => {
          const pct = Math.round((row.data.score / row.data.max) * 100);
          return (
            <div key={row.label} className="space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-zinc-700">{row.label}</span>
                <span className="font-mono font-semibold text-zinc-950 tabular-nums">
                  {row.data.score}
                  <span className="font-normal text-zinc-400">/{row.data.max}</span>
                </span>
              </div>
              <div className="h-1 w-full bg-zinc-200">
                <div
                  className={`h-full ${barFillClass(row.data.score, row.data.max)}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="font-mono text-[11px] text-zinc-500">{row.data.note}</p>
            </div>
          );
        })}
      </section>

      {/* Edge-Termination Scope Note — simple editorial left border */}
      {report.authEdge.edgeProvider && report.tls.supportsHybridMlKem ? (
        <section className="border-l-2 border-zinc-950 pl-4 text-sm leading-relaxed text-zinc-700">
          <span className="font-semibold text-zinc-950">
            Edge-terminated PQC ({report.authEdge.edgeProvider}):{' '}
          </span>
          {report.authEdge.edgeProvider} automatically negotiates{' '}
          <code className="font-mono text-xs text-zinc-950">
            {report.tls.negotiatedGroup}
          </code>{' '}
          for client-to-edge traffic, which is why sites hosted on the same CDN share
          similar transport grades. Full audit readiness still requires verifying
          edge-to-origin TLS, JWT/session signing keys, and internal database column
          sizes.
        </section>
      ) : null}

      {/* Two-Column Technical Specification Sheet — ZERO nested boxes */}
      <section className="grid gap-12 lg:grid-cols-2">
        {/* Column 1: Transport & Hybrid ML-KEM */}
        <div className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-zinc-900 pb-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-950">
              Transport &amp; Hybrid ML-KEM
            </h2>
            <span
              className={`font-mono text-xs font-semibold ${
                report.tls.supportsHybridMlKem ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {report.tls.supportsHybridMlKem ? 'ML-KEM ACTIVE' : 'CLASSICAL ONLY'}
            </span>
          </div>

          <dl className="divide-y divide-zinc-200 text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">TLS Protocol</dt>
              <dd className="font-mono font-medium text-zinc-950">
                {report.tls.protocol ?? 'Unavailable'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Negotiated Group</dt>
              <dd className="font-mono font-medium text-zinc-950">
                {report.tls.negotiatedGroup ?? 'None'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Cipher Suite</dt>
              <dd className="truncate font-mono text-xs text-zinc-800" title={report.tls.cipher}>
                {report.tls.cipher ?? 'N/A'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Fragmentation Risk</dt>
              <dd
                className={`font-mono text-xs font-semibold uppercase ${riskTextColor(report.tls.fragmentationRisk)}`}
              >
                {report.tls.fragmentationRisk}
              </dd>
            </div>
          </dl>

          <p className="text-xs leading-relaxed text-zinc-600">
            {report.tls.fragmentationNote}
          </p>

          {/* Flat Latency Bars */}
          <div className="space-y-3 pt-2">
            <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              <span>Handshake Latency</span>
              {latencyDelta !== null ? (
                <span className="tabular-nums">
                  {latencyDelta >= 0 ? '+' : ''}
                  {latencyDelta} ms delta
                </span>
              ) : null}
            </div>

            <div className="space-y-2.5 font-mono text-xs tabular-nums">
              <div>
                <div className="mb-1 flex justify-between text-zinc-700">
                  <span>Hybrid PQC ClientHello</span>
                  <span>
                    {report.tls.hybridHandshakeMs !== undefined
                      ? `${report.tls.hybridHandshakeMs} ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-zinc-200">
                  <div
                    className="h-full bg-zinc-950"
                    style={{
                      width: `${Math.round(((report.tls.hybridHandshakeMs ?? 0) / maxLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-zinc-500">
                  <span>Classical X25519 Baseline</span>
                  <span>
                    {report.tls.classicalHandshakeMs !== undefined
                      ? `${report.tls.classicalHandshakeMs} ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-zinc-200">
                  <div
                    className="h-full bg-zinc-400"
                    style={{
                      width: `${Math.round(((report.tls.classicalHandshakeMs ?? 0) / maxLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Edge, Auth & ML-DSA Bloat */}
        <div className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-zinc-900 pb-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-950">
              Edge, Auth &amp; Token Bloat
            </h2>
            <span
              className={`font-mono text-xs font-semibold ${
                report.authEdge.hstsEnabled ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {report.authEdge.hstsEnabled ? 'HSTS ENABLED' : 'HSTS MISSING'}
            </span>
          </div>

          <dl className="divide-y divide-zinc-200 text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Edge / CDN</dt>
              <dd className="font-medium text-zinc-950">
                {report.authEdge.edgeProvider ?? 'Direct / Unidentified'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Server Header</dt>
              <dd className="truncate font-mono text-xs text-zinc-800">
                {report.authEdge.serverHeader ?? 'Hidden'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Public OIDC / JWKS</dt>
              <dd className="font-mono text-xs text-zinc-800">
                {report.authEdge.jwksAlgorithms.length > 0
                  ? report.authEdge.jwksAlgorithms.join(', ')
                  : report.authEdge.oidcDiscovered
                    ? 'OIDC discovered'
                    : 'Not exposed at root'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-zinc-500">Cookie 4 KB / Header 8 KB Risk</dt>
              <dd className="font-mono text-xs font-semibold uppercase">
                <span className={riskTextColor(report.authEdge.cookie4KbRisk)}>
                  {report.authEdge.cookie4KbRisk}
                </span>
                <span className="mx-1.5 text-zinc-300">/</span>
                <span className={riskTextColor(report.authEdge.header8KbRisk)}>
                  {report.authEdge.header8KbRisk}
                </span>
              </dd>
            </div>
          </dl>

          {/* Flat JWT Bloat Comparison */}
          <div className="space-y-3 pt-2">
            <div className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              <span>Projected ML-DSA-65 JWT Size</span>
              <span className="text-zinc-900 tabular-nums">
                ~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} B
              </span>
            </div>

            <div className="space-y-2.5 font-mono text-xs tabular-nums">
              <div>
                <div className="mb-1 flex justify-between text-zinc-500">
                  <span>Classical JWT (RS256 / ES256)</span>
                  <span>~620 B</span>
                </div>
                <div className="h-1.5 w-full bg-zinc-200">
                  <div
                    className="h-full bg-zinc-400"
                    style={{ width: `${classicalJwtPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-zinc-800">
                  <span>Post-Quantum JWT (ML-DSA-65)</span>
                  <span>~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} B</span>
                </div>
                <div className="relative h-2 w-full bg-zinc-200">
                  <div
                    className="h-full bg-amber-600"
                    style={{ width: `${mlDsaJwtPct}%` }}
                  />
                  <div
                    className="absolute top-0 h-2 w-0.5 bg-red-600"
                    style={{ left: '50%' }}
                    title="4 KB RFC 6265 Cookie Limit"
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
                  <span>0 B</span>
                  <span className="font-medium text-red-700">4 KB cookie limit</span>
                  <span>8 KB Nginx/ALB</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Certificate Chain — Full-Width Clean Table */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-900 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-950">
            Certificate Chain &amp; Size Budget
          </h2>
          <span className="font-mono text-xs text-zinc-600 tabular-nums">
            {report.tls.totalCertChainBytes.toLocaleString()} / 15,000 B ({certBudgetPct}%)
          </span>
        </div>

        <div className="h-1 w-full bg-zinc-200">
          <div
            className={`h-full ${
              certBudgetPct > 85
                ? 'bg-red-600'
                : certBudgetPct > 65
                  ? 'bg-amber-600'
                  : 'bg-zinc-900'
            }`}
            style={{ width: `${certBudgetPct}%` }}
          />
        </div>

        {report.tls.certificateChain.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="py-2.5 pr-4 font-medium">Subject</th>
                  <th className="py-2.5 pr-4 font-medium">Issuer</th>
                  <th className="py-2.5 pr-4 font-medium">Algorithm</th>
                  <th className="py-2.5 pr-4 font-medium">Expiry</th>
                  <th className="py-2.5 pr-4 font-medium">DER Size</th>
                  <th className="py-2.5 font-medium">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80">
                {report.tls.certificateChain.map((cert, idx) => (
                  <tr key={`${cert.subject}-${idx}`} className="text-zinc-800">
                    <td className="py-2.5 pr-4 font-mono font-medium text-zinc-950">
                      {cert.subject}
                    </td>
                    <td className="py-2.5 pr-4 text-zinc-600">{cert.issuer}</td>
                    <td className="py-2.5 pr-4 font-mono">{cert.algorithm}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums">
                      {cert.daysRemaining !== undefined ? (
                        <span
                          className={
                            cert.daysRemaining < 15
                              ? 'font-semibold text-red-700'
                              : cert.daysRemaining < 45
                                ? 'text-amber-700'
                                : 'text-zinc-600'
                          }
                        >
                          {cert.daysRemaining}d left
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-zinc-600 tabular-nums">
                      {cert.sizeBytes.toLocaleString()} B
                    </td>
                    <td className="py-2.5 font-mono text-[11px]">
                      {cert.isQuantumSafe ? (
                        <span className="font-semibold text-emerald-700">Quantum-safe</span>
                      ) : (
                        <span className="text-zinc-500">Classical WebPKI</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">
            No verified certificate chain available for this target.
          </p>
        )}
      </section>

      {/* Regulatory Readiness — Flat 3-Column Row */}
      <section className="space-y-5">
        <div className="border-b border-zinc-900 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-950">
            Regulatory Mapping
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {report.frameworks.map((fw) => {
            const st = frameworkStatusStyle(fw.status);
            return (
              <div key={fw.framework} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-950">{fw.framework}</h3>
                  <span className={`font-mono text-xs font-semibold ${st.className}`}>
                    {st.label}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-zinc-500">
                  {fw.nextMilestone}
                </p>
                <p className="text-xs leading-relaxed text-zinc-600">{fw.summary}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Prioritized Remediation — Numbered Editorial List */}
      <section className="space-y-4">
        <div className="border-b border-zinc-900 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-950">
            Remediation Actions
          </h2>
        </div>

        {report.recommendations.length === 0 ? (
          <p className="text-sm text-zinc-600">
            No urgent external PQC transport issues detected. Next step: generate a
            CycloneDX 1.6 CBOM covering internal services, JWT stores, and database
            schemas.
          </p>
        ) : (
          <ol className="divide-y divide-zinc-200">
            {report.recommendations.map((rec, idx) => (
              <li key={rec.id} className="grid gap-3 py-5 sm:grid-cols-12">
                <div className="font-mono text-xs sm:col-span-3">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`font-semibold uppercase ${
                        rec.severity === 'critical'
                          ? 'text-red-700'
                          : rec.severity === 'warning'
                            ? 'text-amber-700'
                            : 'text-zinc-600'
                      }`}
                    >
                      {rec.severity}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] uppercase text-zinc-400">
                    {rec.layer}
                  </div>
                </div>

                <div className="space-y-2 sm:col-span-9">
                  <h3 className="text-sm font-semibold text-zinc-950">{rec.title}</h3>
                  <p className="text-xs leading-relaxed text-zinc-600">{rec.detail}</p>
                  <p className="border-l-2 border-zinc-300 pl-3 text-xs leading-relaxed text-zinc-800">
                    <span className="font-semibold">Fix: </span>
                    {rec.remediation}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Collapsible Raw Probe JSON */}
      <details className="border-t border-zinc-200 pt-5">
        <summary className="cursor-pointer font-mono text-xs text-zinc-500 transition hover:text-zinc-950">
          View raw OpenSSL {report.opensslVersion} probe JSON
        </summary>
        <pre className="mt-4 max-h-96 overflow-auto border border-zinc-200 bg-zinc-50 p-4 font-mono text-[11px] leading-relaxed text-zinc-800">
          {JSON.stringify(report, null, 2)}
        </pre>
      </details>
    </div>
  );
}
