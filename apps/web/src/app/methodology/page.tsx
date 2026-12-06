import type { Metadata } from 'next';
import Link from 'next/link';
import { Scale, ShieldAlert } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Scoring Methodology & Transparency — Pyss',
  description:
    'Exact 0–100 Pyss post-quantum readiness scoring rubric, grade thresholds, worked test vectors, and external vs. internal scope boundaries.',
};

const GRADE_THRESHOLDS = [
  { grade: 'A+', range: '95 – 100', meaning: 'Hybrid ML-KEM active, HSTS enabled, clean cert budget & zero fragmentation risk' },
  { grade: 'A', range: '85 – 94', meaning: 'Hybrid ML-KEM active with minor hygiene improvements (e.g., HSTS or cert sizing)' },
  { grade: 'B', range: '70 – 84', meaning: 'Strong baseline but missing either hybrid ML-KEM or multiple secondary controls' },
  { grade: 'C', range: '55 – 69', meaning: 'Classical TLS 1.3 only; vulnerable to Harvest-Now-Decrypt-Later interception' },
  { grade: 'D', range: '40 – 54', meaning: 'Classical TLS with missing HSTS, weak/oversized certs, or fragmentation drops' },
  { grade: 'F', range: '0 – 39', meaning: 'Unreachable TLS endpoint, TLS < 1.3, or severe middlebox breakage' },
];

const TEST_VECTORS = [
  {
    scenario: 'Hybrid ML-KEM on CDN edge (e.g., Cloudflare)',
    inputs: 'TLS 1.3 + X25519MLKEM768, ECDSA cert <=10 KB, HSTS on, no root OIDC, CDN edge, low frag',
    math: '45 + 20 + min(20, 8+10+2) + 15 = 100',
    result: '100 / A+',
  },
  {
    scenario: 'Hybrid ML-KEM on direct origin, no HSTS',
    inputs: 'TLS 1.3 + X25519MLKEM768, RSA-2048 cert <=10 KB, HSTS off, no root OIDC, direct origin, low frag',
    math: '45 + (14+4) + (0+10) + 15 = 88',
    result: '88 / A',
  },
  {
    scenario: 'Classical TLS 1.3 direct origin w/ public OIDC (RS256)',
    inputs: 'TLS 1.3 + X25519 only, ECDSA cert <=10 KB, HSTS on, public OIDC RS256, low frag',
    math: '15 + 20 + (8+6) + 15 = 64',
    result: '64 / C',
  },
  {
    scenario: 'Classical TLS 1.2 + ClientHello middlebox drop',
    inputs: 'TLS 1.2 classical, RSA-2048 cert <=10 KB, HSTS off, no root OIDC, high frag risk',
    math: '0 + 18 + 10 + 0 = 28',
    result: '28 / F',
  },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-12">
      {/* Header */}
      <section className="space-y-3 border-b border-zinc-200/80 pb-8 dark:border-zinc-800/80">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
          Transparency · Open Rubric
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
          Scoring Methodology
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Every Pyss score is deterministic arithmetic computed from live OpenSSL 3.5+ telemetry —
          no opaque AI guessing and no pay-to-boost modifiers. Below is the exact formula implemented
          in our scanner engine.
        </p>
      </section>

      {/* Scope Boundary Callout */}
      <section className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-50/70 px-5 py-4 text-xs leading-relaxed text-amber-950 dark:bg-amber-500/10 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p>
          <strong className="font-semibold">Scope Boundary (Important): </strong>
          External probes measure <strong>client-to-edge public TLS</strong>, certificate chain
          bytes, root HSTS, and public <code className="font-mono">/.well-known</code> OIDC/JWKS
          metadata from a single live prober vantage point. They do <strong>not</strong> observe
          origin-to-CDN TLS, private APIs, database schemas, or HSMs — and regulatory indicators on
          reports are <strong>external TLS alignment signals</strong>, never a formal compliance
          certification.
        </p>
      </section>

      {/* Exact 4-Pillar Arithmetic */}
      <section className="space-y-5">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          <Scale className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          Exact 0–100 Point Breakdown
        </h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          If the target fails to complete a verified TLS handshake (<code className="font-mono">tls.reachable === false</code>),
          the score is immediately <strong className="font-mono">0 / F</strong>. Otherwise, points
          sum across four capped pillars:
        </p>

        <div className="space-y-4">
          {/* Pillar 1 */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                1. Transport &amp; Hybrid ML-KEM Key Exchange
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Max 45 pts
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+15</span>{' '}
                — Endpoint negotiates <code className="font-mono">TLSv1.3</code>.
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+30</span>{' '}
                — Endpoint negotiates hybrid post-quantum key exchange (
                <code className="font-mono">X25519MLKEM768</code> / ML-KEM).
              </li>
            </ul>
          </div>

          {/* Pillar 2 */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                2. Certificate Chain Hygiene &amp; PQC Size Budget
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Max 20 pts
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">20</span>{' '}
                — Chain contains a quantum-safe certificate (e.g., ML-DSA).
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+14</span>{' '}
                — Standard valid classical leaf certificate (RSA &ge; 2048-bit or ECDSA) while
                public WebPKI PQC roots mature.
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+2</span>{' '}
                — Leaf uses <code className="font-mono">ECDSA</code> (leaner size baseline before
                ML-DSA migration).
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">
                  +4 / +2 / +0
                </span>{' '}
                — Total DER certificate chain size: <code className="font-mono">&le; 10,000 B</code>{' '}
                (+4), <code className="font-mono">&le; 15,000 B</code> (+2), or{' '}
                <code className="font-mono">&gt; 15,000 B</code> (+0).
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">4</span>{' '}
                — Weak RSA leaf (<code className="font-mono">&lt; 2048</code> bits).
              </li>
            </ul>
          </div>

          {/* Pillar 3 */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                3. Auth Tokens, Edge Visibility &amp; HSTS
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Max 20 pts
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+8</span>{' '}
                — <code className="font-mono">Strict-Transport-Security</code> (HSTS) header present
                on the scanned root HTTPS response.
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">
                  +12 / +10 / +6
                </span>{' '}
                — Public OIDC/JWKS posture: quantum-safe signing keys (+12), no public OIDC/JWKS
                exposed at root (+10 neutral baseline), or classical quantum-vulnerable JWT keys
                exposed (+6, flags ML-DSA-65 ~4.8 KB cookie/header bloat risk).
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+2</span>{' '}
                — Identified CDN edge provider terminating hybrid ML-KEM (capped at 20 total).
              </li>
            </ul>
          </div>

          {/* Pillar 4 */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#121215]">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                4. Breakage &amp; ClientHello Fragmentation Resilience
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Max 15 pts
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+15</span>{' '}
                — <code className="font-mono">low</code> risk: ~1.2 KB hybrid ClientHello succeeded
                cleanly alongside classical baseline.
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">+9</span>{' '}
                — <code className="font-mono">medium</code> risk: elevated latency delta or partial
                fallback behavior observed.
              </li>
              <li>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">0</span>{' '}
                — <code className="font-mono">high</code> risk: middlebox/firewall dropped or timed
                out on multi-packet hybrid ClientHello while classical TLS succeeded.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Grade Scale */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          Grade Thresholds
        </h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 bg-zinc-50 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                <th className="px-4 py-2.5 font-medium">Grade</th>
                <th className="px-4 py-2.5 font-medium">Score</th>
                <th className="px-4 py-2.5 font-medium">Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700 dark:divide-zinc-800/80 dark:text-zinc-300">
              {GRADE_THRESHOLDS.map((row) => (
                <tr key={row.grade}>
                  <td className="px-4 py-2.5 font-mono font-bold text-zinc-950 dark:text-white">
                    {row.grade}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{row.range}</td>
                  <td className="px-4 py-2.5">{row.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Worked Test Vectors */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          Reproducible Test Vectors
        </h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          These exact scenarios are verified in our automated unit test suite against{' '}
          <code className="font-mono">evaluateScan()</code> on every build:
        </p>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 bg-zinc-50 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                <th className="px-4 py-2.5 font-medium">Scenario</th>
                <th className="px-4 py-2.5 font-medium">Inputs</th>
                <th className="px-4 py-2.5 font-medium">Calculation</th>
                <th className="px-4 py-2.5 font-medium">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700 dark:divide-zinc-800/80 dark:text-zinc-300">
              {TEST_VECTORS.map((v) => (
                <tr key={v.scenario}>
                  <td className="px-4 py-2.5 font-medium text-zinc-950 dark:text-white">
                    {v.scenario}
                  </td>
                  <td className="px-4 py-2.5 text-zinc-600 dark:text-zinc-400">{v.inputs}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{v.math}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {v.result}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Regulatory Reference Precision */}
      <section className="space-y-3 border-t border-zinc-200/80 pt-8 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400">
        <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
          How Framework Alignment Signals Work
        </h2>
        <p>
          Pyss maps live external TLS telemetry against three transition references:{' '}
          <strong className="text-zinc-900 dark:text-zinc-200">NIST IR 8547</strong> (FIPS 203/204
          2030 deprecation / 2035 disallowance timelines),{' '}
          <strong className="text-zinc-900 dark:text-zinc-200">EU NIS2 / DORA</strong> (cryptographic
          inventory and state-of-the-art transport transition expectations), and{' '}
          <strong className="text-zinc-900 dark:text-zinc-200">India RBI Q-SAFE / CERT-In</strong>{' '}
          (expert-committee readiness roadmap and guidance — not a formal compliance certification
          standard). See also our{' '}
          <Link href="/benchmark" className="text-emerald-600 underline dark:text-emerald-400">
            2026 Benchmark
          </Link>{' '}
          and{' '}
          <Link href="/security" className="text-emerald-600 underline dark:text-emerald-400">
            Security Architecture
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
