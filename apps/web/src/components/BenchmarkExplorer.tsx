'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Loader2, Search } from 'lucide-react';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import type { BenchmarkEntry } from '@/lib/benchmark-types';

type StatusFilter = 'all' | 'mlkem' | 'classical' | 'frag_high' | 'oidc';

interface BenchmarkExplorerProps {
  results: BenchmarkEntry[];
  sectors: string[];
}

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

export function BenchmarkExplorer({ results, sectors }: BenchmarkExplorerProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [sector, setSector] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const [scanningDomain, setScanningDomain] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return results.filter((item) => {
      if (sector !== 'all' && item.sector !== sector) return false;
      if (status === 'mlkem' && (!item.reachable || !item.supportsHybridMlKem)) return false;
      if (status === 'classical' && (!item.reachable || item.supportsHybridMlKem)) return false;
      if (status === 'frag_high' && item.fragmentationRisk !== 'high') return false;
      if (status === 'oidc' && !item.oidcDiscovered && item.jwksAlgorithms.length === 0) {
        return false;
      }
      if (q) {
        return (
          item.domain.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          (item.edgeProvider ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [results, query, sector, status]);

  const visibleRows = showAll ? filtered : filtered.slice(0, 30);

  async function triggerLiveScan(domain: string) {
    setScanError(null);
    setScanningDomain(domain);
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setScanError(data.error ?? `Unable to run live scan for ${domain}.`);
        setScanningDomain(null);
        return;
      }
      router.push(`/report/${data.id}`);
    } catch {
      setScanError(`Network error while probing ${domain}.`);
      setScanningDomain(null);
    }
  }

  const filterButtons: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'mlkem', label: 'Hybrid ML-KEM' },
    { id: 'classical', label: 'Classical only' },
    { id: 'frag_high', label: 'High frag risk' },
    { id: 'oidc', label: 'OIDC / JWKS' },
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
      <div className="space-y-4 border-b border-slate-200/90 px-5 py-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Full {results.length}-domain benchmark dataset
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Filter by industry, hybrid ML-KEM status, or click any row to run a fresh live scan.
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
            Showing {visibleRows.length} of {filtered.length}
          </span>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search domain, company, or CDN…"
                aria-label="Search benchmark domains"
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
              />
            </div>

            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              aria-label="Filter by sector"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <option value="all">All sectors ({sectors.length})</option>
              {sectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {filterButtons.map((btn) => {
              const active = status === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setStatus(btn.id)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {scanError ? (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {scanError}
          </p>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              <th className="px-5 py-2.5 font-medium">Organization / Domain</th>
              <th className="px-4 py-2.5 font-medium">Sector</th>
              <th className="px-4 py-2.5 font-medium">Grade</th>
              <th className="px-4 py-2.5 font-medium">TLS &amp; Group</th>
              <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
              <th className="px-4 py-2.5 font-medium">Cert</th>
              <th className="px-5 py-2.5 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {visibleRows.map((row) => (
              <tr
                key={row.domain}
                className="transition hover:bg-slate-50/90 dark:hover:bg-zinc-900/60"
              >
                <td className="px-5 py-3">
                  <div className="font-medium text-slate-900 dark:text-zinc-100">
                    {row.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                    {row.domain}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-zinc-400">{row.sector}</td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  {row.reachable ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${gradeBadgeClasses(row.grade)}`}
                    >
                      <span>{row.grade}</span>
                      <span className="opacity-75">{row.score}</span>
                    </span>
                  ) : (
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                      Unreachable
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono">
                  {row.reachable ? (
                    <div>
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          row.supportsHybridMlKem
                            ? 'text-slate-900 dark:text-zinc-100'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            row.supportsHybridMlKem ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        {row.negotiatedGroup ?? 'Classical'}
                      </span>
                      <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                        {row.protocol ?? 'Unknown'}
                        {row.fragmentationRisk === 'high' ? ' · HIGH FRAG RISK' : ''}
                      </div>
                    </div>
                  ) : (
                    <span className="text-slate-400 dark:text-zinc-500">
                      {row.error?.slice(0, 36) ?? 'TLS error'}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-zinc-400">
                  {row.edgeProvider ?? 'Direct origin'}
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-600 tabular-nums dark:text-zinc-400">
                  {row.leafAlgorithm ?? '—'}
                  {row.totalCertChainBytes > 0 ? (
                    <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                      {row.totalCertChainBytes.toLocaleString()} B
                    </div>
                  ) : null}
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    disabled={scanningDomain !== null}
                    onClick={() => void triggerLiveScan(row.domain)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
                  >
                    {scanningDomain === row.domain ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Scanning…
                      </>
                    ) : (
                      <>
                        Live scan
                        <ArrowUpRight className="h-3 w-3" />
                      </>
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length > 30 ? (
        <div className="border-t border-slate-200/80 px-5 py-3 text-center dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            {showAll
              ? 'Collapse to top 30 rows'
              : `Show all ${filtered.length} matching domains`}
          </button>
        </div>
      ) : null}
    </section>
  );
}
