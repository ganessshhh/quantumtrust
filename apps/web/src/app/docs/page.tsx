import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Bell, FileCode2, ShieldCheck, Terminal } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Documentation — Pyss',
  description:
    'Quickstart guide for Pyss live OpenSSL 3.5+ PQC scanning, CI/CD CycloneDX 1.6 CBOM uploads, webhook alerts, and export formats.',
};

const GH_ACTION = `name: Pyss PQC CBOM Check
on: [push, pull_request]
permissions:
  contents: read
jobs:
  pqc-cbom:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
      - env:
          PYSS_API_KEY: \${{ secrets.PYSS_API_KEY }}
        run: npx @pyss/cli scan . --out cbom.json --upload`;

const WEBHOOK_PAYLOAD = `{
  "event": "pyss.drift.detected",
  "organization": "Acme Corp",
  "domain": "api.acme.com",
  "severity": "critical",
  "summary": "Hybrid ML-KEM lost (X25519MLKEM768 -> X25519); score dropped 96 -> 66 (-30)",
  "score_before": 96,
  "score_after": 66,
  "report_url": "https://www.pyss.site/report/<uuid>",
  "timestamp": "2026-12-06T06:00:12.000Z"
}`;

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-12">
      {/* Header */}
      <section className="space-y-3 border-b border-zinc-200/80 pb-8 dark:border-zinc-800/80">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
          Documentation
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
          How to use Pyss
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Run live OpenSSL 3.5+ post-quantum TLS probes, schedule fleet drift checks, upload
          CycloneDX 1.6 CBOMs from CI, and export audit packs.
        </p>
        <div className="flex flex-wrap gap-2 pt-2 font-mono text-xs">
          <Link
            href="/methodology"
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-zinc-700 transition hover:border-emerald-500/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-300 dark:hover:text-white"
          >
            Scoring Methodology →
          </Link>
          <Link
            href="/security"
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-zinc-700 transition hover:border-emerald-500/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-300 dark:hover:text-white"
          >
            Security Architecture →
          </Link>
          <Link
            href="/refunds"
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-zinc-700 transition hover:border-emerald-500/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-300 dark:hover:text-white"
          >
            Billing &amp; Refunds →
          </Link>
        </div>
      </section>

      {/* 1. Live Scanner */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          1. Live Endpoint Scanner
        </h2>
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Enter any publicly reachable hostname on the{' '}
          <Link href="/" className="font-medium text-emerald-600 underline dark:text-emerald-400">
            scanner homepage
          </Link>{' '}
          (port <code className="font-mono text-xs">443</code> or{' '}
          <code className="font-mono text-xs">8443</code>). Pyss executes two live OpenSSL 3.5+
          handshakes — one advertising hybrid{' '}
          <code className="font-mono text-xs">X25519MLKEM768</code> and one classical{' '}
          <code className="font-mono text-xs">X25519</code> baseline — alongside a root HTTPS
          header and <code className="font-mono text-xs">/.well-known/openid-configuration</code>{' '}
          check.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs dark:border-zinc-800 dark:bg-[#121215]">
            <div className="font-semibold text-zinc-950 dark:text-white">What is checked</div>
            <ul className="mt-2 space-y-1.5 text-zinc-600 dark:text-zinc-400">
              <li>• TLS 1.3 negotiation &amp; hybrid X25519MLKEM768 support</li>
              <li>• Multi-packet ClientHello middlebox timeout / drop detection</li>
              <li>• Public leaf &amp; intermediate certificate DER byte budget</li>
              <li>• Root HSTS header, CDN edge attribution, public OIDC/JWKS keys</li>
            </ul>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs dark:border-zinc-800 dark:bg-[#121215]">
            <div className="font-semibold text-zinc-950 dark:text-white">Public permalink notice</div>
            <p className="mt-2 leading-relaxed text-zinc-600 dark:text-zinc-400">
              Each scan creates a UUID permalink (<code className="font-mono">/report/&lt;uuid&gt;</code>)
              readable by anyone with the link. Only scan public endpoints. Workspace owners can
              delete reports for monitored domains directly from the report page, or email{' '}
              <a
                href="mailto:support@pyss.site"
                className="font-medium text-emerald-600 underline dark:text-emerald-400"
              >
                support@pyss.site
              </a>{' '}
              for removal.
            </p>
          </div>
        </div>
      </section>

      {/* 2. CLI & GitHub Action */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          <Terminal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          2. CI/CD CycloneDX 1.6 CBOM CLI
        </h2>
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          External TLS probes cannot see internal JWT signing code, KMS calls, or narrow SQL{' '}
          <code className="font-mono text-xs">VARCHAR</code> columns. Run{' '}
          <code className="font-mono text-xs">@pyss/cli</code> inside your own CI runner —
          source code never leaves your repository; only the CycloneDX 1.6 cryptographic inventory
          and schema lint summary are uploaded.
        </p>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
          <li>
            Sign in to{' '}
            <Link
              href="/dashboard"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              Dashboard → CI/CD &amp; CBOM
            </Link>{' '}
            and generate a workspace <code className="font-mono">PYSS_API_KEY</code> (stored only
            as a SHA-256 hash on Pyss servers).
          </li>
          <li>
            Add <code className="font-mono">PYSS_API_KEY</code> to your GitHub Actions repository
            secrets.
          </li>
          <li>Add the workflow below to upload a CycloneDX 1.6 snapshot on every push or PR:</li>
        </ol>
        <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200 dark:border-zinc-800">
          {GH_ACTION}
        </pre>
      </section>

      {/* 3. Monitoring & Webhooks */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          3. Fleet Monitoring &amp; Drift Webhooks
        </h2>
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Add domains in{' '}
          <Link
            href="/dashboard"
            className="font-medium text-emerald-600 underline dark:text-emerald-400"
          >
            Dashboard
          </Link>{' '}
          and set each domain to <code className="font-mono text-xs">daily</code>,{' '}
          <code className="font-mono text-xs">weekly</code>, or{' '}
          <code className="font-mono text-xs">manual</code>. Pro and Enterprise workspaces receive
          automated Resend email alerts and signed JSON webhooks (Slack, Discord, or custom HTTPS
          endpoints validated against SSRF blocklists) whenever hybrid ML-KEM is lost or a domain
          score drops past your threshold.
        </p>
        <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200 dark:border-zinc-800">
          {WEBHOOK_PAYLOAD}
        </pre>
      </section>

      {/* 4. Exports & Trust Pages */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
          <FileCode2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          4. Export Formats, Sample Files &amp; Trust Pages
        </h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/samples/sample-cbom-cyclonedx-1.6.json"
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 font-mono text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            Download Sample CycloneDX 1.6 CBOM (.json)
          </a>
          <a
            href="/samples/sample-rfp-pack.csv"
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs font-semibold text-zinc-700 transition hover:border-emerald-500/50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#121215] dark:text-zinc-300 dark:hover:text-white"
          >
            Download Sample RFP Questionnaire (.csv)
          </a>
        </div>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 bg-zinc-50 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                <th className="px-4 py-2.5 font-medium">Format</th>
                <th className="px-4 py-2.5 font-medium">Scope</th>
                <th className="px-4 py-2.5 font-medium">Use case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700 dark:divide-zinc-800/80 dark:text-zinc-300">
              <tr>
                <td className="px-4 py-2.5 font-mono font-semibold">Executive PDF</td>
                <td className="px-4 py-2.5">Single scan (Free) · Full org fleet (Pro+)</td>
                <td className="px-4 py-2.5">Security questionnaires, board briefings, customer RFPs</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-semibold">CycloneDX 1.6 JSON</td>
                <td className="px-4 py-2.5">Single scan &amp; org fleet</td>
                <td className="px-4 py-2.5">Machine-readable cryptographic asset inventory</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-semibold">RFP Questionnaire CSV</td>
                <td className="px-4 py-2.5">Single scan &amp; org fleet (CWE-1236 formula-safe)</td>
                <td className="px-4 py-2.5">Drop-in answers for enterprise vendor security spreadsheets</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-semibold">Hosted Trust Page</td>
                <td className="px-4 py-2.5">
                  <code className="font-mono">/trust/&lt;slug&gt;</code> (Pro+)
                </td>
                <td className="px-4 py-2.5">Live shareable posture page for enterprise buyers</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Support CTA */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#121215] sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
            Need help with an endpoint or CI setup?
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Email{' '}
            <a
              href="mailto:support@pyss.site"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              support@pyss.site
            </a>{' '}
            — we reply within 1 business day.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
        >
          Run a live scan
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
