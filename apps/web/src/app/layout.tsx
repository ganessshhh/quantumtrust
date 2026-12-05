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
    'Check if your TLS endpoints are ready for post-quantum encryption. Live OpenSSL 3.5+ ML-KEM probing, drift alerts, and audit packs.',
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
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#f8fafc] text-slate-900 antialiased transition-colors duration-150 selection:bg-[#5b73e8]/20 selection:text-slate-950 dark:bg-[#0d1117] dark:text-slate-100 dark:selection:bg-[#5b73e8]/30 dark:selection:text-white">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#f8fafc]/90 backdrop-blur-md dark:border-[#1c2333] dark:bg-[#0d1117]/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <Link href="/" className="transition hover:opacity-90">
              <PyssWordmark />
            </Link>

            <div className="flex items-center gap-5 text-xs">
              <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
                <Link
                  href="/#scan"
                  className="font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                >
                  Scan
                </Link>
                <Link
                  href="/benchmark"
                  className="font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                >
                  Benchmark
                </Link>
                <Link
                  href="/pricing"
                  className="font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                >
                  Pricing
                </Link>
                <Link
                  href="/dashboard"
                  className="font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                >
                  Dashboard
                </Link>
              </nav>

              <div className="flex items-center gap-2">
                <Link
                  href="/pricing"
                  className="rounded-lg px-2 py-1.5 font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white md:hidden"
                >
                  Pricing
                </Link>
                <Link
                  href="/dashboard"
                  className="rounded-lg px-2 py-1.5 font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white md:hidden"
                >
                  Dashboard
                </Link>
                <ThemeToggle />
                <Link
                  href="/#scan"
                  className="rounded-lg bg-[#5b73e8] px-3.5 py-1.5 font-semibold text-white transition hover:bg-[#4c64da]"
                >
                  Scan free
                </Link>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">{children}</main>

        <footer className="mt-24 border-t border-slate-200/80 py-10 text-xs text-slate-500 dark:border-[#1c2333] dark:text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-slate-600 dark:text-slate-400">
              <Link href="/#scan" className="hover:text-slate-950 dark:hover:text-white">
                Scan
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/benchmark" className="hover:text-slate-950 dark:hover:text-white">
                Benchmark
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/pricing" className="hover:text-slate-950 dark:hover:text-white">
                Pricing
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/dashboard" className="hover:text-slate-950 dark:hover:text-white">
                Dashboard
              </Link>
            </div>
            <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
              Pyss — Post-quantum Yardstick for Security Status · Zero source stored
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
