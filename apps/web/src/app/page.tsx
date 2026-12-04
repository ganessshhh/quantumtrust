import { Cpu, FileCheck2, LockKeyhole, ShieldAlert } from 'lucide-react';
import { ScanForm } from '@/components/ScanForm';

const PILLARS = [
  {
    icon: LockKeyhole,
    title: 'Hybrid ML-KEM TLS 1.3',
    description:
      'Runs real OpenSSL 3.5+ handshakes forcing X25519MLKEM768 alongside a classical X25519 baseline to verify live HNDL protection.',
  },
  {
    icon: ShieldAlert,
    title: 'Middlebox Fragmentation',
    description:
      'Detects legacy firewalls and load balancers that reset or drop ~1.2 KB multi-packet post-quantum ClientHello handshakes.',
  },
  {
    icon: Cpu,
    title: 'ML-DSA JWT Bloat Check',
    description:
      'Inspects public OIDC/JWKS signing keys and models ML-DSA-65 token growth (~4.8 KB) against 4 KB cookie and 8 KB header walls.',
  },
  {
    icon: FileCheck2,
    title: 'NIST, EU & RBI Mapping',
    description:
      'Maps technical findings cleanly against NIST IR 8547, EU NIS2 / DORA, and India RBI Q-SAFE / CERT-In milestones.',
  },
];

export default function HomePage() {
  return (
    <div className="space-y-16">
      <section className="flex flex-col items-center text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Live Post-Quantum Cryptography Verification
        </div>

        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Pass Enterprise Post-Quantum Security Reviews{' '}
          <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            in minutes, not months.
          </span>
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
          Test any public endpoint for live <code className="font-mono text-slate-200">X25519MLKEM768</code>{' '}
          hybrid TLS 1.3 negotiation, middlebox breakage risks, certificate size budgets, and
          ML-DSA JWT token bloat.
        </p>

        <div className="mt-8 flex w-full justify-center">
          <ScanForm />
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
          <span>Zero source code uploaded</span>
          <span>•</span>
          <span>Strict SSRF &amp; DNS-rebinding protection</span>
          <span>•</span>
          <span>Shareable permalink report + SVG badge</span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-5 transition hover:border-slate-700"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/25">
                <Icon className="h-4.5 w-4.5" />
              </div>
              <h2 className="text-sm font-semibold text-slate-100">{pillar.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {pillar.description}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
