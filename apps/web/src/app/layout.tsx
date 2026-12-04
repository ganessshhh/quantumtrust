import type { Metadata } from 'next';
import Link from 'next/link';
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
    <html lang="en">
      <body className="min-h-screen bg-white text-zinc-950 antialiased selection:bg-zinc-900 selection:text-white">
        <header className="border-b border-zinc-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <Link
              href="/"
              className="flex items-baseline gap-2.5 text-zinc-950 transition hover:opacity-75"
            >
              <span className="text-[15px] font-semibold tracking-tight">
                QuantumTrust
              </span>
              <span className="hidden font-mono text-[11px] text-zinc-400 sm:inline">
                / pqc-audit
              </span>
            </Link>

            <div className="flex items-center gap-5 text-xs text-zinc-500">
              <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                OpenSSL 3.5+ · X25519MLKEM768
              </span>
              <Link
                href="/"
                className="font-medium text-zinc-900 underline-offset-4 hover:underline"
              >
                New scan
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-6 py-12">{children}</main>

        <footer className="mt-24 border-t border-zinc-200 py-8 text-xs text-zinc-500">
          <div className="mx-auto flex max-w-5xl flex-col justify-between gap-2 px-6 sm:flex-row">
            <p>
              QuantumTrust · Live TLS 1.3 probing · Zero source code stored · SSRF-protected
            </p>
            <p className="font-mono text-[11px] text-zinc-400">
              NIST IR 8547 · EU NIS2 / DORA · India RBI Q-SAFE
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
