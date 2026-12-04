'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, Globe, Loader2, ShieldAlert } from 'lucide-react';

const SAMPLE_TARGETS = [
  { domain: 'cloudflare.com', tag: 'Hybrid A+' },
  { domain: 'github.com', tag: 'Classical' },
  { domain: 'accounts.google.com', tag: 'OIDC / JWKS' },
  { domain: 'stripe.com', tag: 'Fintech' },
];

const SCAN_STAGES = [
  'Resolving DNS & enforcing SSRF IP blocklist…',
  'Handshaking X25519MLKEM768 vs X25519 baseline…',
  'Inspecting certificate chain & OIDC/JWKS bloat…',
  'Mapping NIST IR 8547, EU NIS2 & RBI Q-SAFE…',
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
      setError('Please enter a public domain name (e.g., github.com).');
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
        setError(data.error ?? 'Scan failed. Please verify the domain and try again.');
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
          <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Scan another domain…"
            aria-label="Scan another domain"
            spellCheck={false}
            disabled={isScanning}
            className="w-48 rounded-lg border border-slate-700/80 bg-slate-950/90 py-1.5 pl-8 pr-3 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-emerald-500/70 sm:w-60"
          />
        </div>
        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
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
        className="group relative flex flex-col gap-2.5 rounded-2xl border border-slate-700/70 bg-slate-900/90 p-2 shadow-[0_0_50px_-15px_rgba(16,185,129,0.35)] backdrop-blur-md transition focus-within:border-emerald-500/60 sm:flex-row sm:items-center"
      >
        <div className="relative flex flex-1 items-center">
          <Globe className="pointer-events-none absolute left-4 h-4.5 w-4.5 text-slate-400 transition group-focus-within:text-emerald-400" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Enter domain (e.g. github.com, api.company.com)"
            aria-label="Domain to scan for Post-Quantum Cryptography readiness"
            autoComplete="off"
            spellCheck={false}
            disabled={isScanning}
            className="w-full rounded-xl bg-slate-950/80 py-3.5 pl-11 pr-4 font-mono text-sm text-white placeholder-slate-500 outline-none ring-1 ring-slate-800/90 transition focus:ring-emerald-500/50 disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Probing Live…
            </>
          ) : (
            <>
              Run PQC Check
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {isScanning ? (
        <div className="mt-3 flex items-center justify-center gap-2 font-mono text-xs text-emerald-300">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          <span>{SCAN_STAGES[stageIdx]}</span>
        </div>
      ) : (
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
          <span className="text-slate-500">Compare live examples:</span>
          {SAMPLE_TARGETS.map((sample) => (
            <button
              key={sample.domain}
              type="button"
              onClick={() => {
                setDomain(sample.domain);
                void runScan(sample.domain);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 font-mono text-[11px] text-slate-200 transition hover:border-emerald-500/50 hover:bg-slate-800/80 hover:text-white"
            >
              <span>{sample.domain}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-sans text-[10px] text-slate-400">
                {sample.tag}
              </span>
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/50 px-4 py-3 text-left text-sm text-rose-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
