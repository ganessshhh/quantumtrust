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
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { evaluateScan } from '@pyss/pqc-scanner';
import type { PqcGrade, RiskLevel, ScorePillars } from '@pyss/pqc-scanner';
import { AuditPackModal } from '@/components/AuditPackModal';
import { ReportActions } from '@/components/ReportActions';
import { ScanForm } from '@/components/ScanForm';
import { StackPlaybooks } from '@/components/StackPlaybooks';
import { getOrCreateOrganizationForUser } from '@/lib/org-store';
import { getScanReport, isValidReportId } from '@/lib/store';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthenticatedUser } from '@/lib/supabase-ssr';

export const dynamic = 'force-dynamic';

function gradeTileClasses(grade: PqcGrade): string {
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

function riskPillClasses(risk: RiskLevel): string {
  switch (risk) {
    case 'low':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300';
    case 'medium':
      return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300';
    case 'high':
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400';
  }
}

function frameworkPill(status: 'on_track' | 'action_needed' | 'at_risk'): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'on_track':
      return {
        label: 'On track',
        className:
          'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
      };
    case 'action_needed':
      return {
        label: 'Action needed',
        className:
          'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
      };
    default:
      return {
        label: 'At risk',
        className:
          'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300',
      };
  }
}

function pillarBarColor(score: number, max: number): string {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.85) return 'bg-emerald-500';
  if (ratio >= 0.6) return 'bg-indigo-500';
  if (ratio >= 0.4) return 'bg-amber-500';
  return 'bg-rose-500';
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

  let canDelete = false;
  const user = await getAuthenticatedUser().catch(() => null);
  if (user && user.email) {
    const org = await getOrCreateOrganizationForUser(user.id, user.email).catch(() => null);
    const admin = getSupabaseAdmin();
    if (org && admin) {
      const { data: monitored } = await admin
        .from('org_domains')
        .select('id')
        .eq('org_id', org.id)
        .eq('domain', report.domain.toLowerCase())
        .maybeSingle();
      canDelete = Boolean(monitored);
    }
  }

  const hasMeasuredOidc =
    report.authEdge.oidcDiscovered || report.authEdge.jwksAlgorithms.length > 0;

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
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All scans
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <ScanForm compact />
          <ReportActions domain={report.domain} reportId={report.id} canDelete={canDelete} />
        </div>
      </div>

      {/* Hero Summary Panel + 4-Pillar Scoreboard Strip */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-7">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {report.authEdge.edgeProvider ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
                  <Cloud className="h-3.5 w-3.5" />
                  Edge: {report.authEdge.edgeProvider}
                </span>
              ) : (
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                  Direct origin
                </span>
              )}
              {report.authEdge.httpStatus ? (
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  HTTP {report.authEdge.httpStatus}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-zinc-400">
                <Clock className="h-3.5 w-3.5" />
                {new Date(report.scannedAt).toLocaleString('en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>

            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              {report.domain}
              {report.port !== 443 ? (
                <span className="text-slate-400 dark:text-zinc-500">:{report.port}</span>
              ) : null}
            </h1>

            <p className="font-mono text-xs text-slate-500 dark:text-zinc-400">
              OpenSSL {report.opensslVersion} · Resolved IP{' '}
              <span className="text-slate-800 dark:text-zinc-200">
                {report.tls.resolvedIp ?? 'N/A'}
              </span>
              {report.authEdge.redirectLocation ? (
                <span className="text-amber-700 dark:text-amber-300">
                  {' '}
                  · Redirects to {report.authEdge.redirectLocation}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                PQC Score
              </div>
              <div className="text-3xl font-bold text-slate-950 tabular-nums dark:text-white">
                {report.score}
                <span className="text-base font-normal text-slate-400 dark:text-zinc-500">
                  /100
                </span>
              </div>
            </div>
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-xl border text-3xl font-extrabold tabular-nums ${gradeTileClasses(report.grade)}`}
            >
              {report.grade}
            </div>
          </div>
        </div>

        {/* 4-Pillar Breakdown Strip */}
        <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-4.5 dark:border-zinc-800 dark:bg-zinc-900/50 sm:px-7">
          <div className="mb-3 flex items-center justify-between text-[11px]">
            <span className="font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-500">
              Weighted Yardstick (0–100)
            </span>
            <Link
              href="/methodology"
              className="font-mono text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Exact scoring rubric →
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {pillarRows.map((row) => {
            const pct = Math.round((row.data.score / row.data.max) * 100);
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-zinc-300">
                    {row.label}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-zinc-100">
                    {row.data.score}
                    <span className="font-normal text-slate-400 dark:text-zinc-500">
                      /{row.data.max}
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${pillarBarColor(row.data.score, row.data.max)}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p
                  className="truncate font-mono text-[11px] text-slate-500 dark:text-zinc-400"
                  title={row.data.note}
                >
                  {row.data.note}
                </p>
              </div>
            );
          })}
          </div>
        </div>
      </section>

      {/* Edge-Termination Scope Callout */}
      {report.authEdge.edgeProvider && report.tls.supportsHybridMlKem ? (
        <section className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-5 py-3.5 text-xs leading-relaxed text-sky-950 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-100">
          <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <p>
            <strong className="font-semibold">
              Edge-terminated PQC ({report.authEdge.edgeProvider}):{' '}
            </strong>
            {report.authEdge.edgeProvider} automatically negotiates{' '}
            <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-sky-900 dark:bg-zinc-900 dark:text-sky-200">
              {report.tls.negotiatedGroup}
            </code>{' '}
            for client-to-edge traffic — which is why domains on the same CDN share similar
            transport scores. Full audit readiness also covers edge-to-origin TLS, JWT signing
            keys, and internal database column sizing.
          </p>
        </section>
      ) : null}

      {/* Two Clean Side-by-Side Technical Panels */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Panel 1: Transport & Hybrid ML-KEM */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Transport &amp; Hybrid ML-KEM
            </h2>
            {report.tls.supportsHybridMlKem ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                ML-KEM active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                <XCircle className="h-3.5 w-3.5" />
                Classical only
              </span>
            )}
          </div>

          <dl className="divide-y divide-slate-100 text-sm dark:divide-zinc-800/80">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">TLS Protocol</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                {report.tls.protocol ?? 'Unavailable'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">Negotiated Group</dt>
              <dd
                className={`font-mono font-semibold ${
                  report.tls.supportsHybridMlKem
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {report.tls.negotiatedGroup ?? 'None'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">Cipher Suite</dt>
              <dd
                className="truncate font-mono text-xs text-slate-700 dark:text-zinc-300"
                title={report.tls.cipher}
              >
                {report.tls.cipher ?? 'N/A'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">Fragmentation Risk</dt>
              <dd>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${riskPillClasses(report.tls.fragmentationRisk)}`}
                >
                  {report.tls.fragmentationRisk}
                </span>
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
            {report.tls.fragmentationNote}
          </p>

          {/* Handshake Latency Bars */}
          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-zinc-800/80">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-zinc-300">
                Handshake latency
              </span>
              {latencyDelta !== null ? (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-zinc-400">
                  {latencyDelta >= 0 ? '+' : ''}
                  {latencyDelta} ms delta
                </span>
              ) : null}
            </div>
            <div className="space-y-2 font-mono text-xs tabular-nums">
              <div>
                <div className="mb-1 flex justify-between text-slate-700 dark:text-zinc-300">
                  <span>Hybrid PQC ClientHello</span>
                  <span className="font-medium text-slate-900 dark:text-zinc-100">
                    {report.tls.hybridHandshakeMs !== undefined
                      ? `${report.tls.hybridHandshakeMs} ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                    style={{
                      width: `${Math.round(((report.tls.hybridHandshakeMs ?? 0) / maxLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-500 dark:text-zinc-400">
                  <span>Classical X25519 Baseline</span>
                  <span>
                    {report.tls.classicalHandshakeMs !== undefined
                      ? `${report.tls.classicalHandshakeMs} ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-slate-400 dark:bg-zinc-500"
                    style={{
                      width: `${Math.round(((report.tls.classicalHandshakeMs ?? 0) / maxLatency) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Edge, Auth & ML-DSA Bloat */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Edge, Auth &amp; Token Bloat
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                report.authEdge.hstsEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
              }`}
            >
              HSTS: {report.authEdge.hstsEnabled ? 'Enabled' : 'Missing'}
            </span>
          </div>

          <dl className="divide-y divide-slate-100 text-sm dark:divide-zinc-800/80">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">CDN / Edge Provider</dt>
              <dd className="font-medium text-slate-900 dark:text-zinc-100">
                {report.authEdge.edgeProvider ?? 'Direct / Unidentified'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">Server Header</dt>
              <dd className="truncate font-mono text-xs text-slate-700 dark:text-zinc-300">
                {report.authEdge.serverHeader ?? 'Hidden'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">Public OIDC / JWKS</dt>
              <dd className="font-mono text-xs text-slate-700 dark:text-zinc-300">
                {report.authEdge.jwksAlgorithms.length > 0
                  ? report.authEdge.jwksAlgorithms.join(', ')
                  : report.authEdge.oidcDiscovered
                    ? 'OIDC issuer discovered'
                    : 'Not exposed at root'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-slate-500 dark:text-zinc-400">4 KB Cookie / 8 KB Header</dt>
              <dd className="flex items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${riskPillClasses(report.authEdge.cookie4KbRisk)}`}
                >
                  {report.authEdge.cookie4KbRisk}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${riskPillClasses(report.authEdge.header8KbRisk)}`}
                >
                  {report.authEdge.header8KbRisk}
                </span>
              </dd>
            </div>
          </dl>

          {/* ML-DSA-65 JWT Bloat Meter */}
          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-zinc-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700 dark:text-zinc-300">
                {hasMeasuredOidc
                  ? 'Projected ML-DSA-65 JWT size (OIDC detected)'
                  : 'Reference ML-DSA-65 JWT scenario (no public OIDC detected)'}
              </span>
              <span className="font-mono text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                ~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} B
              </span>
            </div>
            {!hasMeasuredOidc ? (
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Baseline engineering estimate shown for planning — no public OIDC/JWKS issuer was
                exposed at this domain&apos;s root.
              </p>
            ) : null}
            <div className="space-y-2 font-mono text-xs tabular-nums">
              <div>
                <div className="mb-1 flex justify-between text-slate-500 dark:text-zinc-400">
                  <span>Classical JWT (RS256 / ES256)</span>
                  <span>~620 B</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-slate-400 dark:bg-zinc-500"
                    style={{ width: `${classicalJwtPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-800 dark:text-zinc-200">
                  <span>Post-Quantum JWT (ML-DSA-65)</span>
                  <span className="font-medium">
                    ~{report.authEdge.projectedMlDsa65JwtBytes.toLocaleString()} B
                  </span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{ width: `${mlDsaJwtPct}%` }}
                  />
                  <div
                    className="absolute top-0 h-2 w-0.5 bg-rose-600 dark:bg-rose-400"
                    style={{ left: '50%' }}
                    title="4 KB RFC 6265 Cookie Limit"
                  />
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-slate-500 dark:text-zinc-500">
                  <span>0 B</span>
                  <span className="font-medium text-rose-600 dark:text-rose-400">
                    ▲ 4 KB cookie wall
                  </span>
                  <span>8 KB Nginx/ALB</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Certificate Chain Panel */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
            <FileKey2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Certificate Chain &amp; PQC Size Budget
          </h2>
          <span className="font-mono text-xs text-slate-600 tabular-nums dark:text-zinc-400">
            {report.tls.totalCertChainBytes.toLocaleString()} / 15,000 B ({certBudgetPct}%)
          </span>
        </div>

        <div className="px-6 pt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className={`h-full rounded-full ${
                certBudgetPct > 85
                  ? 'bg-rose-500'
                  : certBudgetPct > 65
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${certBudgetPct}%` }}
            />
          </div>
        </div>

        {report.tls.certificateChain.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-6 py-2.5 font-medium">Subject</th>
                  <th className="px-4 py-2.5 font-medium">Issuer</th>
                  <th className="px-4 py-2.5 font-medium">Algorithm</th>
                  <th className="px-4 py-2.5 font-medium">Expiry</th>
                  <th className="px-4 py-2.5 font-medium">DER Size</th>
                  <th className="px-6 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {report.tls.certificateChain.map((cert, idx) => (
                  <tr key={`${cert.subject}-${idx}`} className="text-slate-700 dark:text-zinc-300">
                    <td className="px-6 py-3 font-mono font-medium text-slate-900 dark:text-zinc-100">
                      {cert.subject}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-zinc-400">{cert.issuer}</td>
                    <td className="px-4 py-3 font-mono">{cert.algorithm}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {cert.daysRemaining !== undefined ? (
                        <span
                          className={
                            cert.daysRemaining < 15
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : cert.daysRemaining < 45
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-slate-600 dark:text-zinc-400'
                          }
                        >
                          {cert.daysRemaining}d left
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 tabular-nums dark:text-zinc-400">
                      {cert.sizeBytes.toLocaleString()} B
                    </td>
                    <td className="px-6 py-3">
                      {cert.isQuantumSafe ? (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                          Quantum-safe
                        </span>
                      ) : (
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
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
          <p className="p-6 text-xs text-slate-500 dark:text-zinc-400">
            No verified certificate chain available for this target.
          </p>
        )}
      </section>

      {/* External TLS Alignment Signals */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            External TLS Alignment Signals
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">
            Public TLS/edge alignment indicators — not formal compliance certification ·{' '}
            <Link
              href="/methodology"
              className="text-emerald-600 underline dark:text-emerald-400"
            >
              Scope
            </Link>
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {report.frameworks.map((fw) => {
            const pill = frameworkPill(fw.status);
            return (
              <div
                key={fw.framework}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {fw.framework}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pill.className}`}
                  >
                    {pill.label}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                  {fw.nextMilestone}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                  {fw.summary}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Prioritized Remediation Panel */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Prioritized Remediation Actions
          </h2>
        </div>

        {report.recommendations.length === 0 ? (
          <div className="p-6 text-sm text-emerald-800 dark:text-emerald-300">
            No urgent external PQC transport issues detected. Next step: generate a CycloneDX
            1.6 CBOM covering internal services, JWT stores, and database schemas.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {report.recommendations.map((rec) => (
              <div key={rec.id} className="flex items-start gap-3.5 p-6">
                {rec.severity === 'critical' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                ) : rec.severity === 'warning' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                )}
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {rec.title}
                    </h3>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                      {rec.layer}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                    {rec.detail}
                  </p>
                  <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-zinc-900 dark:text-zinc-300">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      Fix:{' '}
                    </span>
                    {rec.remediation}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Stack-Specific Copy-Paste Remediation Playbooks */}
      <StackPlaybooks
        domain={report.domain}
        edgeProvider={report.authEdge.edgeProvider}
        serverHeader={report.authEdge.serverHeader}
      />

      {/* Founding Pilot Audit Pack CTA + Modal */}
      <AuditPackModal domain={report.domain} scanId={report.id} />

      {/* Raw OpenSSL Telemetry Drawer */}
      <details className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <summary className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 transition hover:text-slate-950 dark:text-zinc-400 dark:hover:text-zinc-100">
          <FileCode2 className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          Inspect raw OpenSSL {report.opensslVersion} probe JSON
        </summary>
        <pre className="mt-3 max-h-96 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {JSON.stringify(report, null, 2)}
        </pre>
      </details>

      {/* Public Permalink & Retention Notice */}
      <p className="text-center font-mono text-[11px] text-slate-400 dark:text-zinc-500">
        Shareable permalink (/report/{report.id}) · Retained up to 90 days ·{' '}
        <Link href="/privacy" className="underline hover:text-slate-600 dark:hover:text-zinc-300">
          Privacy Policy
        </Link>{' '}
        · Takedown:{' '}
        <a
          href="mailto:support@pyss.site"
          className="underline hover:text-slate-600 dark:hover:text-zinc-300"
        >
          support@pyss.site
        </a>
      </p>
    </div>
  );
}
