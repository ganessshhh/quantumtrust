import Link from 'next/link';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import { ScanForm } from '@/components/ScanForm';
import { getRecentScans } from '@/lib/store';

export const dynamic = 'force-dynamic';

const METHODOLOGY = [
  {
    index: '01',
    weight: '45 pts',
    title: 'Hybrid ML-KEM transport',
    body: 'Executes live OpenSSL 3.5+ TLS 1.3 handshakes forcing X25519MLKEM768 alongside a classical X25519 baseline.',
  },
  {
    index: '02',
    weight: '20 pts',
    title: 'Certificate chain budget',
    body: 'Inspects leaf and intermediate key algorithms, expiry windows, and total DER size against 15 KB PQC handshake limits.',
  },
  {
    index: '03',
    weight: '20 pts',
    title: 'Edge, HSTS & JWT bloat',
    body: 'Identifies CDN edge termination, probes public OIDC/JWKS keys, and models ML-DSA-65 JWT growth against 4 KB cookie and 8 KB header walls.',
  },
  {
    index: '04',
    weight: '15 pts',
    title: 'Fragmentation resilience',
    body: 'Measures latency delta and flags middleboxes or firewalls that drop ~1.2 KB multi-packet post-quantum ClientHello handshakes.',
  },
];

function gradeTextColor(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'text-emerald-700';
    case 'B':
      return 'text-sky-700';
    case 'C':
      return 'text-amber-700';
    default:
      return 'text-red-700';
  }
}

export default async function HomePage() {
  const recentScans = await getRecentScans(8);

  return (
    <div className="space-y-16">
      {/* Editorial Hero — no boxes, left-aligned, direct */}
      <section className="max-w-3xl space-y-6 pt-2">
        <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">
          Post-Quantum Cryptography Endpoint Audit
        </p>

        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.08]">
          Verify live post-quantum TLS and breakage risks in seconds.
        </h1>

        <p className="max-w-2xl text-base leading-relaxed text-zinc-600">
          Enter any public hostname to run a real OpenSSL 3.5+{' '}
          <code className="font-mono text-sm text-zinc-900">X25519MLKEM768</code> probe,
          check middlebox ClientHello tolerance, model ML-DSA-65 JWT bloat, and map gaps to
          NIST IR 8547, EU NIS2/DORA, and India RBI Q-SAFE.
        </p>

        <div className="pt-2">
          <ScanForm />
        </div>
      </section>

      {/* Recent Scans — Flat Hairline Table */}
      {recentScans.length > 0 ? (
        <section className="border-t border-zinc-200 pt-10">
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Recent scans
            </h2>
            <span className="font-mono text-xs text-zinc-400">
              {recentScans.length} stored locally
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="py-2.5 pr-4 font-medium">Domain</th>
                  <th className="py-2.5 pr-4 font-medium">Score</th>
                  <th className="py-2.5 pr-4 font-medium">Negotiated Group</th>
                  <th className="py-2.5 pr-4 font-medium">Edge / Origin</th>
                  <th className="py-2.5 pr-4 font-medium">Cert Chain</th>
                  <th className="py-2.5 text-right font-medium">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80">
                {recentScans.map((scan) => (
                  <tr
                    key={scan.id}
                    className="group transition hover:bg-zinc-50"
                  >
                    <td className="py-3 pr-4">
                      <Link
                        href={`/report/${scan.id}`}
                        className="font-mono text-sm font-medium text-zinc-950 underline-offset-4 group-hover:underline"
                      >
                        {scan.domain}
                      </Link>
                      <div className="font-mono text-[11px] text-zinc-400">
                        {scan.tls.resolvedIp ?? 'Unresolved'}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums">
                      <span className={`font-semibold ${gradeTextColor(scan.grade)}`}>
                        {scan.grade}
                      </span>
                      <span className="ml-1.5 text-xs text-zinc-500">
                        {scan.score}/100
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-800">
                      {scan.tls.negotiatedGroup ?? '—'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-600">
                      {scan.authEdge.edgeProvider ?? 'Direct origin'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-600 tabular-nums">
                      {scan.tls.totalCertChainBytes.toLocaleString()} B
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-zinc-500 tabular-nums">
                      {scan.tls.hybridHandshakeMs !== undefined
                        ? `${scan.tls.hybridHandshakeMs} ms`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Methodology — Flat Typographic Grid with Hairlines */}
      <section className="border-t border-zinc-200 pt-10">
        <div className="mb-8 flex items-baseline justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
            How the 100-point audit works
          </h2>
          <span className="font-mono text-xs text-zinc-400">
            Zero source code uploaded · Pinned-IP SSRF guard
          </span>
        </div>

        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {METHODOLOGY.map((item) => (
            <div key={item.index} className="space-y-2 border-t border-zinc-200 pt-4">
              <div className="flex items-baseline justify-between font-mono text-xs">
                <span className="text-zinc-400">{item.index}</span>
                <span className="text-zinc-900">{item.weight}</span>
              </div>
              <h3 className="text-sm font-semibold text-zinc-950">{item.title}</h3>
              <p className="text-xs leading-relaxed text-zinc-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
