'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { PqcGrade, ScanRecommendation } from '@quantumtrust/pqc-scanner';
import type { DashboardWorkspaceData } from '@/lib/org-store';

type DashboardTab = 'overview' | 'ci' | 'trust';

const ALL_FRAMEWORKS = [
  'NIST IR 8547',
  'EU NIS2 / DORA',
  'India RBI Q-SAFE / CERT-In',
] as const;

const GH_ACTION_SNIPPET = `name: QuantumTrust PQC CBOM Check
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
          QUANTUMTRUST_API_KEY: \${{ secrets.QUANTUMTRUST_API_KEY }}
        run: npx @quantumtrust/cli scan . --out cbom.json --upload`;

function gradeBadgeClasses(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300';
    case 'B':
      return 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300';
    case 'C':
      return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300';
    default:
      return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300';
  }
}

function scoreToGradeLabel(score: number): PqcGrade {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export function DashboardClient({
  initialData,
  userEmail,
}: {
  initialData: DashboardWorkspaceData;
  userEmail: string;
}) {
  const router = useRouter();
  const { organization, domains, cbomSnapshots, trustPage } = initialData;

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  // Domain controls
  const [newDomain, setNewDomain] = useState('');
  const [addingDomain, setAddingDomain] = useState(false);
  const [rescanningId, setRescanningId] = useState<string | null>(null);
  const [rescanAllProgress, setRescanAllProgress] = useState<string | null>(null);
  const [domainError, setDomainError] = useState<string | null>(null);

  // API Key & CI controls
  const [rotatingKey, setRotatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [copiedTrustLink, setCopiedTrustLink] = useState(false);

  // Trust Page settings
  const [orgName, setOrgName] = useState(organization.name);
  const [slug, setSlug] = useState(organization.slug);
  const [isPublic, setIsPublic] = useState(trustPage.isPublic);
  const [headline, setHeadline] = useState(trustPage.headline ?? '');
  const [contactEmail, setContactEmail] = useState(trustPage.contactEmail ?? userEmail);
  const [frameworks, setFrameworks] = useState<string[]>(trustPage.enabledFrameworks);
  const [savingTrust, setSavingTrust] = useState(false);
  const [trustMessage, setTrustMessage] = useState<string | null>(null);
  const [trustError, setTrustError] = useState<string | null>(null);

  // Portfolio metrics
  const scannedDomains = useMemo(
    () => domains.filter((d) => d.latestScan !== null),
    [domains]
  );
  const avgScore = useMemo(() => {
    if (scannedDomains.length === 0) return null;
    return Math.round(
      scannedDomains.reduce((sum, d) => sum + (d.latestScan?.score ?? 0), 0) /
        scannedDomains.length
    );
  }, [scannedDomains]);
  const mlkemCount = useMemo(
    () => scannedDomains.filter((d) => d.latestScan?.tls.supportsHybridMlKem).length,
    [scannedDomains]
  );
  const mlkemPct =
    scannedDomains.length > 0 ? Math.round((mlkemCount / scannedDomains.length) * 100) : 0;

  const latestCbom = cbomSnapshots[0] ?? null;

  // Deduplicated priority recommendations across all monitored domains
  const topActions = useMemo(() => {
    const map = new Map<string, { rec: ScanRecommendation; domains: string[] }>();
    for (const d of scannedDomains) {
      for (const rec of d.latestScan?.recommendations ?? []) {
        if (rec.severity === 'info') continue;
        const existing = map.get(rec.id);
        if (existing) {
          existing.domains.push(d.domain);
        } else {
          map.set(rec.id, { rec, domains: [d.domain] });
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => {
        if (a.rec.severity !== b.rec.severity) {
          return a.rec.severity === 'critical' ? -1 : 1;
        }
        return b.domains.length - a.domains.length;
      })
      .slice(0, 5);
  }, [scannedDomains]);

  async function handleAddDomain(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newDomain.trim()) return;
    setDomainError(null);
    setAddingDomain(true);
    try {
      const res = await fetch('/api/org/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: newDomain.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setDomainError(data.error ?? 'Could not add domain.');
        setAddingDomain(false);
        return;
      }
      setNewDomain('');
      setAddingDomain(false);
      router.refresh();
    } catch {
      setDomainError('Network error while adding domain.');
      setAddingDomain(false);
    }
  }

  async function handleRescan(id: string) {
    setDomainError(null);
    setRescanningId(id);
    try {
      const res = await fetch('/api/org/domains/rescan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setDomainError(data?.error ?? 'Rescan failed.');
      }
      router.refresh();
    } finally {
      setRescanningId(null);
    }
  }

  async function handleRescanAll() {
    if (domains.length === 0) return;
    setDomainError(null);
    for (let i = 0; i < domains.length; i++) {
      const item = domains[i];
      if (!item) continue;
      setRescanAllProgress(`${i + 1}/${domains.length}`);
      const res = await fetch('/api/org/domains/rescan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
      if (res.status === 429) {
        setDomainError('Rate limit reached during bulk rescan — wait a minute and continue.');
        break;
      }
    }
    setRescanAllProgress(null);
    router.refresh();
  }

  async function handleDeleteDomain(id: string) {
    setDomainError(null);
    await fetch('/api/org/domains', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    router.refresh();
  }

  async function handleRotateKey() {
    setRotatingKey(true);
    try {
      const res = await fetch('/api/org/api-key', { method: 'POST' });
      const data = (await res.json()) as { apiKey?: string };
      if (res.ok && data.apiKey) {
        setRevealedKey(data.apiKey);
        router.refresh();
      }
    } finally {
      setRotatingKey(false);
    }
  }

  async function copyText(value: string, setter: (v: boolean) => void) {
    await navigator.clipboard.writeText(value);
    setter(true);
    setTimeout(() => setter(false), 2000);
  }

  function toggleFramework(fw: string) {
    setFrameworks((prev) =>
      prev.includes(fw) ? prev.filter((item) => item !== fw) : [...prev, fw]
    );
  }

  async function handleSaveTrustPage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTrustError(null);
    setTrustMessage(null);
    setSavingTrust(true);
    try {
      const res = await fetch('/api/org/trust-page', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgName,
          slug,
          isPublic,
          headline,
          contactEmail,
          enabledFrameworks: frameworks,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setTrustError(data.error ?? 'Failed to save Trust Page settings.');
        setSavingTrust(false);
        return;
      }
      setTrustMessage('Trust Page settings saved.');
      setSavingTrust(false);
      router.refresh();
    } catch {
      setTrustError('Network error while saving settings.');
      setSavingTrust(false);
    }
  }

  const tabs: Array<{ id: DashboardTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview & Domains', count: domains.length },
    { id: 'ci', label: 'CI/CD & CBOM', count: cbomSnapshots.length },
    { id: 'trust', label: 'Trust Page & Exports' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              {organization.name}
            </h1>
            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              {organization.plan}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-zinc-400">
            {userEmail} · /trust/{organization.slug}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {trustPage.isPublic ? (
            <>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    `${window.location.origin}/trust/${organization.slug}`,
                    setCopiedTrustLink
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {copiedTrustLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 text-slate-400" />
                )}
                {copiedTrustLink ? 'Copied URL' : 'Copy Trust URL'}
              </button>
              <Link
                href={`/trust/${organization.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Public Trust Page
              </Link>
            </>
          ) : null}

          <form action="/api/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-2xs transition hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              Sign out
            </button>
          </form>
        </div>
      </section>

      {/* 4-Column Portfolio KPI Strip */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="grid divide-y divide-slate-200/80 dark:divide-zinc-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="space-y-1 p-5">
            <div className="text-xs text-slate-500 dark:text-zinc-400">Portfolio PQC Score</div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
                {avgScore !== null ? `${avgScore}/100` : '—'}
              </span>
              {avgScore !== null ? (
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${gradeBadgeClasses(scoreToGradeLabel(avgScore))}`}
                >
                  {scoreToGradeLabel(avgScore)}
                </span>
              ) : null}
            </div>
            <p className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              Across {scannedDomains.length} scanned endpoint{scannedDomains.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="space-y-1.5 p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span>Hybrid ML-KEM Coverage</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-zinc-100">
                {mlkemPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${mlkemPct}%` }}
              />
            </div>
            <p className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              {mlkemCount} of {scannedDomains.length} endpoints on X25519MLKEM768
            </p>
          </div>

          <div className="space-y-1 p-5">
            <div className="text-xs text-slate-500 dark:text-zinc-400">CI CBOM &amp; Linter</div>
            <div className="text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
              {latestCbom ? `${latestCbom.quantumSafeCount} safe` : 'Not linked'}
            </div>
            <p className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              {latestCbom
                ? `${latestCbom.quantumVulnerableCount} classical · ${latestCbom.schemaLintFindings.length} bloat warns`
                : 'Connect @quantumtrust/cli in CI'}
            </p>
          </div>

          <div className="space-y-1 p-5">
            <div className="text-xs text-slate-500 dark:text-zinc-400">Hosted Trust Center</div>
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  trustPage.isPublic ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-zinc-600'
                }`}
              />
              <span className="text-lg font-bold text-slate-950 dark:text-white">
                {trustPage.isPublic ? 'Published' : 'Private draft'}
              </span>
            </div>
            <p className="truncate font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              /trust/{organization.slug}
            </p>
          </div>
        </div>
      </section>

      {/* Clean Tab Bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-zinc-800">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                active
                  ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined ? (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Monitored Domains */}
      {activeTab === 'overview' ? (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800 lg:flex-row lg:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Globe className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Monitored Endpoints
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Add your root, API, and auth subdomains to track live X25519MLKEM768 posture.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <form onSubmit={handleAddDomain} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="api.yourcompany.com"
                    disabled={addingDomain}
                    className="w-48 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:w-56"
                  />
                  <button
                    type="submit"
                    disabled={addingDomain}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                  >
                    {addingDomain ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Add &amp; scan
                  </button>
                </form>

                {domains.length > 0 ? (
                  <button
                    type="button"
                    disabled={rescanAllProgress !== null}
                    onClick={() => void handleRescanAll()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${rescanAllProgress ? 'animate-spin' : ''}`}
                    />
                    {rescanAllProgress ? `Scanning ${rescanAllProgress}…` : 'Rescan all'}
                  </button>
                ) : null}
              </div>
            </div>

            {domainError ? (
              <div className="border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
                {domainError}
              </div>
            ) : null}

            {domains.length === 0 ? (
              <div className="p-8 text-center">
                <Lock className="mx-auto h-7 w-7 text-slate-300 dark:text-zinc-700" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Add your first domain to monitor
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-zinc-400">
                  Start with your main domain, API gateway, or auth host (e.g.,{' '}
                  <code className="font-mono">api.company.com</code>). Each scan checks hybrid
                  ML-KEM TLS 1.3, cert chain budget, and OIDC/JWKS bloat.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                      <th className="px-6 py-2.5 font-medium">Endpoint</th>
                      <th className="px-4 py-2.5 font-medium">Grade</th>
                      <th className="px-4 py-2.5 font-medium">Key Exchange</th>
                      <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
                      <th className="px-4 py-2.5 font-medium">Cert &amp; HSTS</th>
                      <th className="px-6 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {domains.map((item) => (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-zinc-900/50"
                      >
                        <td className="px-6 py-3">
                          {item.latestScan ? (
                            <Link
                              href={`/report/${item.latestScan.id}`}
                              className="inline-flex items-center gap-1 font-mono font-medium text-slate-900 hover:text-indigo-600 dark:text-zinc-100 dark:hover:text-indigo-300"
                            >
                              {item.domain}
                              <ArrowUpRight className="h-3 w-3 text-slate-400" />
                            </Link>
                          ) : (
                            <span className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                              {item.domain}
                            </span>
                          )}
                          {item.latestScan?.tls.resolvedIp ? (
                            <div className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                              {item.latestScan.tls.resolvedIp}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {item.latestScan ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${gradeBadgeClasses(item.latestScan.grade)}`}
                            >
                              {item.latestScan.grade} · {item.latestScan.score}
                            </span>
                          ) : (
                            <span className="text-slate-400">Pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {item.latestScan ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-zinc-300">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  item.latestScan.tls.supportsHybridMlKem
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-500'
                                }`}
                              />
                              {item.latestScan.tls.negotiatedGroup ?? 'Classical'}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-zinc-400">
                          {item.latestScan?.authEdge.edgeProvider ?? 'Direct origin'}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 tabular-nums dark:text-zinc-400">
                          {item.latestScan ? (
                            <>
                              {item.latestScan.tls.totalCertChainBytes.toLocaleString()} B ·{' '}
                              <span
                                className={
                                  item.latestScan.authEdge.hstsEnabled
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-300'
                                }
                              >
                                {item.latestScan.authEdge.hstsEnabled ? 'HSTS' : 'No HSTS'}
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {item.latestScan ? (
                              <a
                                href={`/api/exports/rfp-pack?scanId=${encodeURIComponent(item.latestScan.id)}&format=cbom`}
                                download
                                title="Download CycloneDX 1.6 CBOM"
                                className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-indigo-500/50"
                              >
                                CBOM
                              </a>
                            ) : null}
                            <button
                              type="button"
                              disabled={rescanningId === item.id || rescanAllProgress !== null}
                              onClick={() => void handleRescan(item.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                              <RefreshCw
                                className={`h-3 w-3 ${rescanningId === item.id ? 'animate-spin' : ''}`}
                              />
                              Rescan
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteDomain(item.id)}
                              aria-label={`Remove ${item.domain}`}
                              className="rounded-md border border-slate-200 p-1 text-slate-400 transition hover:border-rose-200 hover:text-rose-600 dark:border-zinc-800 dark:hover:border-rose-500/30 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Aggregated Action Items Across All Monitored Domains */}
          {topActions.length > 0 ? (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
              <div className="border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Top Remediation Priorities Across Your Fleet
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {topActions.map(({ rec, domains: affected }) => (
                  <div key={rec.id} className="space-y-1.5 px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {rec.title}
                      </h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          rec.severity === 'critical'
                            ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                            : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                        }`}
                      >
                        {rec.severity} · {affected.length} endpoint{affected.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                      Affected: {affected.join(', ')}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                      {rec.remediation}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* TAB 2: CI/CD & CBOM */}
      {activeTab === 'ci' ? (
        <div className="space-y-6">
          <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Zero-Source-Code GitHub Action &amp; CLI
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Your source code stays inside GitHub Actions. Only the sanitized CycloneDX 1.6
                  CBOM and SQL/Prisma/Nginx size-bloat findings are uploaded.
                </p>
              </div>
              <button
                type="button"
                disabled={rotatingKey}
                onClick={() => void handleRotateKey()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {organization.hasApiKey ? 'Rotate API key' : 'Generate API key'}
              </button>
            </div>

            {revealedKey ? (
              <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  <span>Copy now — displayed once (stored only as a SHA-256 hash)</span>
                  <button
                    type="button"
                    onClick={() => void copyText(revealedKey, setCopiedKey)}
                    className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 text-[11px] text-emerald-800 shadow-2xs dark:bg-zinc-900 dark:text-emerald-200"
                  >
                    {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedKey ? 'Copied' : 'Copy key'}
                  </button>
                </div>
                <code className="block break-all font-mono text-xs text-emerald-950 dark:text-emerald-100">
                  {revealedKey}
                </code>
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                <span>Drop into `.github/workflows/quantumtrust-pqc.yml`</span>
                <button
                  type="button"
                  onClick={() => void copyText(GH_ACTION_SNIPPET, setCopiedYaml)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {copiedYaml ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedYaml ? 'Copied YAML' : 'Copy YAML'}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                {GH_ACTION_SNIPPET}
              </pre>
            </div>
          </section>

          {/* Uploaded CBOM Snapshots + Expandable Schema Lint Findings */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Uploaded CI CBOM Snapshots ({cbomSnapshots.length})
              </h2>
            </div>

            {cbomSnapshots.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 dark:text-zinc-400">
                No CBOM snapshots uploaded yet. Generate an API key above, add it to GitHub Secrets
                as <code className="font-mono">QUANTUMTRUST_API_KEY</code>, and push a commit.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {cbomSnapshots.map((snap) => (
                  <div key={snap.id} className="space-y-3 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          {snap.repoName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                          Commit {snap.commitSha ? snap.commitSha.slice(0, 8) : 'manual'} ·{' '}
                          {new Date(snap.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                          {snap.quantumSafeCount} safe
                        </span>
                        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                          {snap.quantumVulnerableCount} classical
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {snap.schemaLintFindings.length} schema/config warns
                        </span>
                      </div>
                    </div>

                    {snap.schemaLintFindings.length > 0 ? (
                      <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                        <summary className="cursor-pointer text-xs font-medium text-slate-700 dark:text-zinc-300">
                          View {snap.schemaLintFindings.length} PQC schema/config bloat finding
                          {snap.schemaLintFindings.length === 1 ? '' : 's'}
                        </summary>
                        <ul className="mt-3 space-y-2 text-xs">
                          {snap.schemaLintFindings.map((f) => (
                            <li
                              key={f.id}
                              className="rounded-md border border-slate-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-950"
                            >
                              <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-zinc-100">
                                [{f.severity.toUpperCase()}] {f.file}:{f.line} — {f.title}
                              </div>
                              <p className="mt-1 text-[11px] text-slate-600 dark:text-zinc-400">
                                Fix: {f.remediation}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 3: Trust Page & Procurement Exports */}
      {activeTab === 'trust' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Procurement Export Pack (works even when Trust Page is private!) */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] lg:col-span-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              <Download className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Organization RFP Evidence Exports
            </h2>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Generate combined procurement artifacts across all{' '}
              <strong>{scannedDomains.length}</strong> monitored endpoint
              {scannedDomains.length === 1 ? '' : 's'} — works whether your Trust Page is private
              or public.
            </p>

            <div className="space-y-2.5 pt-1">
              <a
                href="/api/exports/rfp-pack?scope=org&format=cbom"
                download
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-900 transition hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-100 dark:hover:border-indigo-500/50"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    <strong className="block">CycloneDX 1.6 CBOM (JSON)</strong>
                    <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                      Machine-readable cryptographic inventory
                    </span>
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </a>

              <a
                href="/api/exports/rfp-pack?scope=org&format=csv"
                download
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-900 transition hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-100 dark:hover:border-indigo-500/50"
              >
                <span className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    <strong className="block">RFP Questionnaire Answers (CSV)</strong>
                    <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                      10 pre-filled NIST / NIS2 / RBI answers
                    </span>
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </a>

              <a
                href="/api/exports/rfp-pack?scope=org&format=md"
                download
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-900 transition hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-100 dark:hover:border-indigo-500/50"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span>
                    <strong className="block">Executive Readiness Summary (MD)</strong>
                    <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                      CISO summary + remediation roadmap
                    </span>
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </a>
            </div>
          </section>

          {/* Hosted Trust Page Customizer */}
          <form
            onSubmit={handleSaveTrustPage}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] lg:col-span-7"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Hosted PQC Trust Page Settings
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                />
                Publicly visible
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Organization name
                </label>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Public URL slug (/trust/…)
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Security contact email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Enabled compliance frameworks
              </span>
              <div className="flex flex-wrap gap-2">
                {ALL_FRAMEWORKS.map((fw) => {
                  const checked = frameworks.includes(fw);
                  return (
                    <button
                      key={fw}
                      type="button"
                      onClick={() => toggleFramework(fw)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                        checked
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                      }`}
                    >
                      {fw}
                    </button>
                  );
                })}
              </div>
            </div>

            {trustError ? (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{trustError}</p>
            ) : null}
            {trustMessage ? (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {trustMessage}
              </p>
            ) : null}

            <div className="flex items-center justify-between pt-2">
              <span className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                /trust/{slug}
              </span>
              <button
                type="submit"
                disabled={savingTrust}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              >
                {savingTrust ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Save Trust Page
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
