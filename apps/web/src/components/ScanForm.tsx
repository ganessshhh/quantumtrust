'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, Globe, Loader2, ShieldAlert } from 'lucide-react';

const SAMPLE_TARGETS = [
  { domain: 'cloudflare.com', hint: 'Hybrid' },
  { domain: 'github.com', hint: 'Classical' },
  { domain: 'accounts.google.com', hint: 'OIDC' },
  { domain: 'stripe.com', hint: 'Fintech' },
];

const SCAN_STAGES = [
  'Resolving DNS and validating public IP range…',
  'Probing TLS 1.3 X25519MLKEM768 vs X25519 baseline…',
  'Inspecting certificate chain and OIDC/JWKS endpoints…',
  'Calculating score and regulatory mapping…',
];

interface ScanFormProps {
  initialDomain?: string;
  compact?: boolean;
}

export function ScanForm({ initialDomain = '', compact = false }: ScanFormProps) {
  const router = useRouter();
  const [domain, setDomain] = useState(initialDomain);
  const [isScanning, setIsScanning] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isScanning) {
      setStageIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % SCAN_STAGES.length);
    }, 950);
    return () => clearInterval(timer);
  }, [isScanning]);

  async function runScan(targetDomain: string) {
    const trimmed = targetDomain.trim();
    if (!trimmed) {
      setError('Enter a public domain name (for example, github.com).');
      return;
    }

    setError(null);
    setIsScanning(true);

    try {
      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: trimmed }),
      });

      const data = (await response.json()) as {
        id?: string;
        error?: string;
      };

      if (!response.ok || !data.id) {
        setError(data.error ?? 'Scan failed. Check the domain and try again.');
        setIsScanning(false);
        return;
      }

      router.push(`/report/${data.id}`);
      router.refresh();
    } catch {
      setError('Network error while running the scan. Please try again.');
      setIsScanning(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runScan(domain);
  }

  if (compact) {
    return (
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex items-center">
          <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Scan another domain…"
            aria-label="Scan another domain"
            spellCheck={false}
            disabled={isScanning}
            className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 font-mono text-xs text-slate-900 placeholder-slate-400 shadow-2xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-indigo-400 sm:w-56"
          />
        </div>
        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-slate-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Scan'}
        </button>
      </form>
    );
  }

  return (
    <div className="w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-md shadow-slate-900/5 ring-1 ring-slate-900/[0.03] transition focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/15 dark:border-zinc-700/80 dark:bg-zinc-950/90 dark:shadow-none dark:ring-white/[0.04] dark:focus-within:border-indigo-400/80 dark:focus-within:ring-indigo-500/20 sm:flex-row sm:items-center"
      >
        <div className="relative flex flex-1 items-center">
          <Globe className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="api.yourcompany.com"
            aria-label="Domain to audit for Post-Quantum Cryptography readiness"
            autoComplete="off"
            spellCheck={false}
            disabled={isScanning}
            className="w-full rounded-lg bg-transparent py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 placeholder-slate-400 outline-none disabled:opacity-60 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
        </div>

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-zinc-950"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Probing live…
            </>
          ) : (
            <>
              Run PQC check
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {isScanning ? (
        <p className="mt-3 flex items-center gap-2 font-mono text-xs text-indigo-700 dark:text-indigo-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {SCAN_STAGES[stageIdx]}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-500">
          <span>Try live:</span>
          {SAMPLE_TARGETS.map((sample) => (
            <button
              key={sample.domain}
              type="button"
              onClick={() => {
                setDomain(sample.domain);
                void runScan(sample.domain);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <span>{sample.domain}</span>
              <span className="font-sans text-[10px] text-slate-400 dark:text-zinc-500">
                {sample.hint}
              </span>
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
