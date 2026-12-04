import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import './globals.css';

export const metadata: Metadata = {
  title: 'QuantumTrust — Instant Post-Quantum Cryptography (PQC) Readiness Checker',
  description:
    'Verify live hybrid ML-KEM (X25519MLKEM768) TLS 1.3 support, middlebox ClientHello fragmentation risks, ML-DSA JWT bloat, and NIST / EU NIS2 / India RBI Q-SAFE readiness.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-slate-100 transition hover:opacity-90"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/40">
                <ShieldCheck className="h-4.5 w-4.5 text-emerald-400" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                Quantum<span className="text-emerald-400">Trust</span>
              </span>
            </Link>

            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="hidden rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 font-mono text-[11px] text-slate-300 sm:inline-block">
                OpenSSL 3.5+ · X25519MLKEM768
              </span>
              <Link
                href="/"
                className="rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white"
              >
                New Scan
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>

        <footer className="mt-16 border-t border-slate-800/70 py-8 text-center text-xs text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
            <p>
              QuantumTrust PQC Readiness Checker · Zero source code stored · SSRF-hardened live probing
            </p>
            <p className="font-mono text-[11px] text-slate-500">
              NIST IR 8547 · EU NIS2 / DORA · India RBI Q-SAFE
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
