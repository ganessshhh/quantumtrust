'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

const SAMPLE_DOMAINS = [
  'cloudflare.com',
  'github.com',
  'accounts.google.com',
  'stripe.com',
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
        <input
          type="text"
          name="domain"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="Scan another domain…"
          aria-label="Scan another domain"
          spellCheck={false}
          disabled={isScanning}
          className="w-48 border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-zinc-900 sm:w-56"
        />
        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center gap-1.5 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
        >
          {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Scan'}
        </button>
      </form>
    );
  }

  return (
    <div className="max-w-xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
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
          className="flex-1 border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-zinc-950 disabled:bg-zinc-50 disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex items-center justify-center gap-2 bg-zinc-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Probing…
            </>
          ) : (
            'Run PQC check'
          )}
        </button>
      </form>

      {isScanning ? (
        <p className="mt-3 font-mono text-xs text-zinc-600">
          {SCAN_STAGES[stageIdx]}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          <span>Try:</span>
          {SAMPLE_DOMAINS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setDomain(sample);
                void runScan(sample);
              }}
              className="font-mono text-zinc-700 underline decoration-zinc-300 underline-offset-4 transition hover:text-zinc-950 hover:decoration-zinc-950"
            >
              {sample}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <p
          role="alert"
          className="mt-3 border-l-2 border-red-600 pl-3 text-xs font-medium text-red-700"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
