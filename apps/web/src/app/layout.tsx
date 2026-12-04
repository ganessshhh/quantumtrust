import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import './globals.css';

export const metadata: Metadata = {
  title: 'QuantumTrust — Post-Quantum Cryptography (PQC) Readiness & Breakage Scanner',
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
      <body className="qt-grid-bg min-h-screen bg-[#050811] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#050811]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-slate-100 transition hover:opacity-90"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 ring-1 ring-emerald-400/40">
                <ShieldCheck className="h-4.5 w-4.5 text-emerald-400" />
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-bold leading-none tracking-tight">
                  Quantum<span className="text-emerald-400">Trust</span>
                </span>
                <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                  PQC Readiness Engine
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1 font-mono text-[11px] text-emerald-300/90 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                OpenSSL 3.5+ · X25519MLKEM768
              </span>
              <Link
                href="/"
                className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white"
              >
                New Scan
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>

        <footer className="mt-20 border-t border-slate-800/60 py-8 text-xs text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
            <p>
              QuantumTrust · Live OpenSSL 3.5+ Probing · Zero Source Code Stored · SSRF-Hardened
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
