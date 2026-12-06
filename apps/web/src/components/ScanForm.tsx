'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, Globe, Loader2, ShieldAlert } from 'lucide-react';

const SAMPLE_TARGETS = [
  'cloudflare.com',
  'github.com',
  'accounts.google.com',
  'stripe.com',
];

const SCAN_STAGES = [
  'Resolving public IP…',
  'Probing TLS 1.3 X25519MLKEM768 vs X25519…',
  'Inspecting cert chain & OIDC/JWKS…',
  'Calculating 0–100 score…',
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
      setError('Enter a public domain name, e.g. github.com');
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
      setError('Network error while scanning. Please try again.');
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
          <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Scan another domain…"
            aria-label="Scan another domain"
            spellCheck={false}
            disabled={isScanning}
            className="w-48 rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 font-mono text-xs text-zinc-900 placeholder-zinc-400 outline-none transition focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500 sm:w-56"
          />
        </div>
        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
        >
          {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Check'}
        </button>
      </form>
    );
  }

  return (
    <div className="w-full max-w-2xl">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xs transition focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/10 dark:border-zinc-800 dark:bg-[#121215] dark:focus-within:border-emerald-500/80 dark:focus-within:ring-emerald-500/15 sm:flex-row sm:items-center"
      >
        <div className="relative flex flex-1 items-center">
          <Globe className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="api.yourcompany.com"
            aria-label="Domain to check"
            autoComplete="off"
            spellCheck={false}
            disabled={isScanning}
            className="w-full rounded-lg bg-transparent py-2.5 pl-10 pr-3 font-mono text-sm text-zinc-900 placeholder-zinc-400 outline-none disabled:opacity-60 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
        </div>

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Probing…
            </>
          ) : (
            <>
              Check domain
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {isScanning ? (
        <p className="mt-3 flex items-center gap-2 font-mono text-xs text-emerald-600 dark:text-emerald-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {SCAN_STAGES[stageIdx]}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-500">
          <span className="font-mono text-[11px]">Try live:</span>
          {SAMPLE_TARGETS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setDomain(sample);
                void runScan(sample);
              }}
              className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 font-mono text-[11px] text-zinc-700 transition hover:border-emerald-500/50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-300 dark:hover:border-emerald-500/60 dark:hover:text-white"
            >
              {sample}
            </button>
          ))}
        </div>
      )}

      <p className="mt-2.5 text-[11px] text-zinc-400 dark:text-zinc-500">
        Scans create a shareable permalink · Public domains only ·{' '}
        <Link href="/privacy" className="underline hover:text-zinc-600 dark:hover:text-zinc-300">
          Privacy
        </Link>{' '}
        &amp;{' '}
        <Link
          href="/methodology"
          className="underline hover:text-zinc-600 dark:hover:text-zinc-300"
        >
          Methodology
        </Link>
      </p>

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
