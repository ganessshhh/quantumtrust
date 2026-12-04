'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Globe, Loader2, ShieldAlert } from 'lucide-react';

const SAMPLE_DOMAINS = ['cloudflare.com', 'google.com', 'github.com'];

export function ScanForm() {
  const router = useRouter();
  const [domain, setDomain] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runScan(targetDomain: string) {
    const trimmed = targetDomain.trim();
    if (!trimmed) {
      setError('Please enter a public domain name (e.g., cloudflare.com).');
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
    } catch {
      setError('Network error while running the scan. Please try again.');
      setIsScanning(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runScan(domain);
  }

  return (
    <div className="w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-2.5 shadow-2xl shadow-emerald-950/20 sm:flex-row sm:items-center"
      >
        <div className="relative flex flex-1 items-center">
          <Globe className="pointer-events-none absolute left-3.5 h-4.5 w-4.5 text-slate-500" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="api.yourcompany.com"
            aria-label="Domain to scan for Post-Quantum Cryptography readiness"
            autoComplete="off"
            spellCheck={false}
            disabled={isScanning}
            className="w-full rounded-xl bg-slate-950/90 py-3.5 pl-10 pr-4 font-mono text-sm text-slate-100 placeholder-slate-500 outline-none ring-1 ring-slate-800 transition focus:ring-emerald-500/70 disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Probing TLS 1.3...
            </>
          ) : (
            <>
              Run Free PQC Check
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span>Try live:</span>
        {SAMPLE_DOMAINS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={isScanning}
            onClick={() => {
              setDomain(sample);
              void runScan(sample);
            }}
            className="rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
          >
            {sample}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
