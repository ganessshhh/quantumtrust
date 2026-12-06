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
    'Live OpenSSL 3.5+ post-quantum TLS readiness checks, daily drift monitoring, PDF audit packs, and hosted Trust Pages.',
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
      <body className="min-h-screen bg-[#fafafa] text-zinc-900 antialiased transition-colors duration-150 selection:bg-emerald-500/20 selection:text-zinc-950 dark:bg-[#09090b] dark:text-zinc-100 dark:selection:bg-emerald-500/30 dark:selection:text-white">
        <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#fafafa]/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <Link href="/" className="transition hover:opacity-90">
              <PyssWordmark />
            </Link>

            <nav aria-label="Primary" className="hidden items-center gap-1 text-xs md:flex">
              <Link
                href="/"
                className="rounded-lg px-3 py-1.5 font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                Scanner
              </Link>
              <Link
                href="/benchmark"
                className="rounded-lg px-3 py-1.5 font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                Benchmark
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg px-3 py-1.5 font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                Pricing
              </Link>
              <Link
                href="/docs"
                className="rounded-lg px-3 py-1.5 font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-white"
              >
                Docs
              </Link>
            </nav>

            <div className="flex items-center gap-2 text-xs">
              <Link
                href="/benchmark"
                className="rounded-lg px-2 py-1.5 font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white md:hidden"
              >
                Benchmark
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg px-2 py-1.5 font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white md:hidden"
              >
                Pricing
              </Link>
              <ThemeToggle />
              <Link
                href="/dashboard"
                className="rounded-lg bg-zinc-950 px-3.5 py-1.5 font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>

        <footer className="mt-24 border-t border-zinc-200/80 py-10 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-500">
          <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-zinc-600 dark:text-zinc-400 sm:justify-start">
                <Link href="/" className="hover:text-zinc-950 dark:hover:text-white">
                  Scanner
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/benchmark" className="hover:text-zinc-950 dark:hover:text-white">
                  Benchmark
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/pricing" className="hover:text-zinc-950 dark:hover:text-white">
                  Pricing
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/docs" className="hover:text-zinc-950 dark:hover:text-white">
                  Docs
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/methodology" className="hover:text-zinc-950 dark:hover:text-white">
                  Methodology
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/dashboard" className="hover:text-zinc-950 dark:hover:text-white">
                  Dashboard
                </Link>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-zinc-500 dark:text-zinc-400 sm:justify-end">
                <Link href="/security" className="hover:text-zinc-950 dark:hover:text-white">
                  Security
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/privacy" className="hover:text-zinc-950 dark:hover:text-white">
                  Privacy
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/terms" className="hover:text-zinc-950 dark:hover:text-white">
                  Terms
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/refunds" className="hover:text-zinc-950 dark:hover:text-white">
                  Refunds
                </Link>
                <span aria-hidden="true">·</span>
                <a
                  href="mailto:support@pyss.site"
                  className="font-mono text-[11px] hover:text-zinc-950 dark:hover:text-white"
                >
                  support@pyss.site
                </a>
              </div>
            </div>

            <div className="flex flex-col items-center justify-between gap-2 border-t border-zinc-200/70 pt-4 font-mono text-[11px] text-zinc-400 dark:border-zinc-800/70 dark:text-zinc-500 sm:flex-row">
              <span>Pyss — Post-quantum Yardstick for Security Status</span>
              <span>External TLS signals only · Zero source stored · security@pyss.site</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
