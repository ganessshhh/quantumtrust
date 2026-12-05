import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Link from 'next/link';
import { PyssWordmark } from '@/components/PyssLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Pyss — Post-quantum Yardstick for Security Status',
  description:
    'Live OpenSSL 3.5+ verification for hybrid ML-KEM (X25519MLKEM768) TLS 1.3, ClientHello fragmentation, ML-DSA JWT sizing, automated drift alerts, and NIST / EU NIS2 / India RBI Q-SAFE compliance.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#f8fafc] text-slate-900 antialiased transition-colors duration-150 selection:bg-indigo-100 selection:text-indigo-900 dark:bg-[#09090b] dark:text-zinc-100 dark:selection:bg-indigo-500/30 dark:selection:text-indigo-200">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-lg dark:border-zinc-800/80 dark:bg-[#09090b]/85">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="transition hover:opacity-90">
                <PyssWordmark />
              </Link>
              <span className="hidden h-4 w-px bg-slate-200 dark:bg-zinc-800 lg:inline-block" />
              <span className="hidden text-xs font-medium text-slate-500 dark:text-zinc-400 lg:inline-block">
                Post-quantum Yardstick for Security Status
              </span>
            </div>

            <nav aria-label="Primary" className="hidden items-center gap-1 text-xs md:flex">
              <Link
                href="/"
                className="rounded-lg px-3 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                Scanner
              </Link>
              <Link
                href="/benchmark"
                className="rounded-lg px-3 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                2026 Benchmark
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg px-3 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                Pricing
              </Link>
            </nav>

            <div className="flex items-center gap-2 text-xs">
              <Link
                href="/benchmark"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
              >
                Benchmark
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 md:hidden"
              >
                Pricing
              </Link>
              <ThemeToggle />
              <Link
                href="/dashboard"
                className="rounded-lg bg-slate-950 px-3.5 py-1.5 font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-zinc-200"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>

        <footer className="mt-24 border-t border-slate-200/90 bg-white py-12 text-xs text-slate-500 dark:border-zinc-800/80 dark:bg-[#09090b] dark:text-zinc-400">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-12 sm:px-6">
            <div className="space-y-3 sm:col-span-6">
              <PyssWordmark showTagline />
              <p className="max-w-sm leading-relaxed text-slate-500 dark:text-zinc-400">
                Empirical post-quantum cryptography readiness verification powered by native
                OpenSSL 3.5+ dual handshakes, zero-source-code CBOM generation, and SSRF-hardened
                probing.
              </p>
            </div>

            <div className="space-y-2.5 sm:col-span-3">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-900 dark:text-zinc-200">
                Platform
              </div>
              <ul className="space-y-1.5">
                <li>
                  <Link href="/" className="transition hover:text-indigo-600 dark:hover:text-indigo-400">
                    Live PQC Scanner
                  </Link>
                </li>
                <li>
                  <Link
                    href="/benchmark"
                    className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    2026 Readiness Benchmark
                  </Link>
                </li>
                <li>
                  <Link
                    href="/pricing"
                    className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    Pricing &amp; Plans
                  </Link>
                </li>
                <li>
                  <Link
                    href="/dashboard"
                    className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    Workspace Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 sm:col-span-3">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-900 dark:text-zinc-200">
                Standards Mapped
              </div>
              <ul className="space-y-1.5 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                <li>NIST IR 8547 (FIPS 203/204)</li>
                <li>EU NIS2 / DORA</li>
                <li>India RBI Q-SAFE / CERT-In</li>
                <li>CycloneDX 1.6 CBOM</li>
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-10 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-slate-100 px-4 pt-6 text-[11px] text-slate-400 dark:border-zinc-800/80 dark:text-zinc-500 sm:flex-row sm:px-6">
            <span>Pyss · Post-quantum Yardstick for Security Status</span>
            <span className="font-mono">OpenSSL 3.5+ · X25519MLKEM768 · Zero source stored</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
