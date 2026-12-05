import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Mail,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import { getPublicTrustPageData } from '@/lib/org-store';

export const dynamic = 'force-dynamic';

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

export default async function TrustPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const data = await getPublicTrustPageData(slug.toLowerCase());

  if (!data) {
    notFound();
  }

  const { organization, trustPage, domains, latestCbom } = data;
  const scannedDomains = domains.filter((d) => d.latestScan !== null);
  const mlkemCount = scannedDomains.filter((d) => d.latestScan?.tls.supportsHybridMlKem).length;
  const avgScore =
    scannedDomains.length > 0
      ? Math.round(
          scannedDomains.reduce((sum, d) => sum + (d.latestScan?.score ?? 0), 0) /
            scannedDomains.length
        )
      : null;

  return (
    <div className="space-y-8">
      {/* Verified Trust Center Header */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] sm:p-8">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Pyss Verified Post-Quantum Trust Center
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              {organization.name}
            </h1>

            <p className="max-w-2xl text-sm text-slate-600 dark:text-zinc-400">
              {trustPage.headline ??
                `${organization.name} — Live Post-Quantum Cryptography & Cryptographic Inventory Attestation`}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {trustPage.enabledFrameworks.map((fw) => (
                <span
                  key={fw}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] text-slate-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {fw}
                </span>
              ))}
              {trustPage.contactEmail ? (
                <a
                  href={`mailto:${trustPage.contactEmail}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {trustPage.contactEmail}
                </a>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/exports/rfp-pack?trustSlug=${encodeURIComponent(organization.slug)}&format=pdf`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <FileText className="h-3.5 w-3.5" />
              Executive PDF
            </a>
            <a
              href={`/api/exports/rfp-pack?trustSlug=${encodeURIComponent(organization.slug)}&format=cbom`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              CycloneDX 1.6 CBOM
            </a>
            <a
              href={`/api/exports/rfp-pack?trustSlug=${encodeURIComponent(organization.slug)}&format=csv`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              RFP Answers CSV
            </a>
            <a
              href={`/api/exports/rfp-pack?trustSlug=${encodeURIComponent(organization.slug)}&format=md`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileText className="h-3.5 w-3.5" />
              Executive Summary
            </a>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-6 grid gap-4 border-t border-slate-200 pt-6 dark:border-zinc-800 sm:grid-cols-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">Average PQC Score</div>
            <div className="mt-1 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
              {avgScore !== null ? `${avgScore}/100` : 'Pending'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              Hybrid ML-KEM Endpoints
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
              {mlkemCount} / {scannedDomains.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              CI CycloneDX 1.6 CBOM
            </div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {latestCbom
                ? `${latestCbom.quantumSafeCount} safe · ${latestCbom.quantumVulnerableCount} tracked`
                : 'Live endpoint CBOM available'}
            </div>
          </div>
        </div>
      </section>

      {/* Monitored Endpoints Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
            <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Verified Public Endpoints ({domains.length})
          </h2>
        </div>

        {domains.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 dark:text-zinc-400">
            No endpoints published yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-6 py-2.5 font-medium">Endpoint</th>
                  <th className="px-4 py-2.5 font-medium">Grade</th>
                  <th className="px-4 py-2.5 font-medium">Key Exchange</th>
                  <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
                  <th className="px-6 py-2.5 text-right font-medium">Live Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {domains.map((item) => (
                  <tr key={item.id}>
                    <td className="px-6 py-3 font-mono font-medium text-slate-900 dark:text-zinc-100">
                      {item.domain}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {item.latestScan ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${gradeBadgeClasses(item.latestScan.grade)}`}
                        >
                          {item.latestScan.grade} · {item.latestScan.score}
                        </span>
                      ) : (
                        <span className="text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-zinc-300">
                      {item.latestScan?.tls.negotiatedGroup ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-zinc-400">
                      {item.latestScan?.authEdge.edgeProvider ?? 'Direct origin'}
                    </td>
                    <td className="px-6 py-3 text-right">
                      {item.latestScan ? (
                        <Link
                          href={`/report/${item.latestScan.id}`}
                          className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          Inspect report
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Latest CI CBOM Snapshot Summary */}
      {latestCbom ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              CI/CD Cryptographic Bill of Materials ({latestCbom.repoName})
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Zero source code stored
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
            Last CI snapshot:{' '}
            <span className="font-mono">{new Date(latestCbom.createdAt).toLocaleString()}</span> ·{' '}
            <strong>{latestCbom.quantumSafeCount}</strong> quantum-safe primitives ·{' '}
            <strong>{latestCbom.quantumVulnerableCount}</strong> classical primitives tracked ·{' '}
            <strong>{latestCbom.schemaLintFindings.length}</strong> schema/config bloat findings.
          </p>
        </section>
      ) : null}
    </div>
  );
}
