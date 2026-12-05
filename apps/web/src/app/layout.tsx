import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import './globals.css';

export const metadata: Metadata = {
  title: 'QuantumTrust — Post-Quantum TLS & Breakage Audit',
  description:
    'Live OpenSSL 3.5+ verification for hybrid ML-KEM (X25519MLKEM768) TLS 1.3, ClientHello fragmentation, ML-DSA JWT sizing, and NIST / NIS2 / RBI Q-SAFE compliance.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors duration-150 selection:bg-indigo-100 selection:text-indigo-900 dark:bg-[#09090b] dark:text-zinc-100 dark:selection:bg-indigo-500/30 dark:selection:text-indigo-200">
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-zinc-800/90 dark:bg-[#09090b]/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-slate-900 transition hover:opacity-85 dark:text-zinc-100"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-950">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight">
                QuantumTrust
              </span>
            </Link>

            <div className="flex items-center gap-2.5 text-xs">
              <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[11px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 md:inline-block">
                OpenSSL 3.5+ · X25519MLKEM768
              </span>
              <Link
                href="/benchmark"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-slate-50 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/50 dark:hover:bg-zinc-800 dark:hover:text-indigo-300"
              >
                2026 Benchmark
              </Link>
              <Link
                href="/pricing"
                className="hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white sm:inline-block"
              >
                Pricing
              </Link>
              <Link
                href="/dashboard"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                Dashboard
              </Link>
              <ThemeToggle />
              <Link
                href="/"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                New scan
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>

        <footer className="mt-20 border-t border-slate-200 bg-white py-8 text-xs text-slate-500 dark:border-zinc-800/80 dark:bg-[#09090b] dark:text-zinc-500">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
            <p>
              QuantumTrust · Live TLS 1.3 probing · Zero source code stored · SSRF-protected
            </p>
            <p className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              NIST IR 8547 · EU NIS2 / DORA · India RBI Q-SAFE
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
