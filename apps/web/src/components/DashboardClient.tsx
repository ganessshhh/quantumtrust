'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { PqcGrade } from '@quantumtrust/pqc-scanner';
import type { DashboardWorkspaceData } from '@/lib/org-store';

const ALL_FRAMEWORKS = [
  'NIST IR 8547',
  'EU NIS2 / DORA',
  'India RBI Q-SAFE / CERT-In',
] as const;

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

export function DashboardClient({
  initialData,
  userEmail,
}: {
  initialData: DashboardWorkspaceData;
  userEmail: string;
}) {
  const router = useRouter();
  const { organization, domains, cbomSnapshots, trustPage } = initialData;

  // Domain controls
  const [newDomain, setNewDomain] = useState('');
  const [addingDomain, setAddingDomain] = useState(false);
  const [rescanningId, setRescanningId] = useState<string | null>(null);
  const [domainError, setDomainError] = useState<string | null>(null);

  // API Key controls
  const [rotatingKey, setRotatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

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

  async function copyKey() {
    if (!revealedKey) return;
    await navigator.clipboard.writeText(revealedKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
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

  return (
    <div className="space-y-8">
      {/* Top Workspace Header */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] md:flex-row md:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              {organization.name}
            </h1>
            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              {organization.plan}
            </span>
          </div>
          <p className="font-mono text-xs text-slate-500 dark:text-zinc-400">
            Signed in as {userEmail} · Slug: /trust/{organization.slug}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {trustPage.isPublic ? (
            <Link
              href={`/trust/${organization.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Trust Page
            </Link>
          ) : null}

          {trustPage.isPublic && domains.some((d) => d.latestScan) ? (
            <>
              <a
                href={`/api/exports/rfp-pack?trustSlug=${encodeURIComponent(organization.slug)}&format=cbom`}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                Org CBOM
              </a>
              <a
                href={`/api/exports/rfp-pack?trustSlug=${encodeURIComponent(organization.slug)}&format=csv`}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                RFP CSV
              </a>
            </>
          ) : null}

          <form action="/api/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              Sign out
            </button>
          </form>
        </div>
      </section>

      {/* 1. Monitored Domains */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              <Globe className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Monitored Endpoints ({domains.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Track your root, API, and auth subdomains in one place and feed them into your public
              Trust Page.
            </p>
          </div>

          <form onSubmit={handleAddDomain} className="flex items-center gap-2">
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="api.yourcompany.com"
              disabled={addingDomain}
              className="w-52 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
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
        </div>

        {domainError ? (
          <div className="border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
            {domainError}
          </div>
        ) : null}

        {domains.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 dark:text-zinc-400">
            No domains added yet. Add your first endpoint above (for example,{' '}
            <code className="font-mono">api.yourcompany.com</code>) to run a live OpenSSL 3.5+ scan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-6 py-2.5 font-medium">Domain</th>
                  <th className="px-4 py-2.5 font-medium">Grade</th>
                  <th className="px-4 py-2.5 font-medium">TLS Group</th>
                  <th className="px-4 py-2.5 font-medium">Edge / Origin</th>
                  <th className="px-6 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {domains.map((item) => (
                  <tr key={item.id}>
                    <td className="px-6 py-3 font-mono font-medium text-slate-900 dark:text-zinc-100">
                      {item.latestScan ? (
                        <Link
                          href={`/report/${item.latestScan.id}`}
                          className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-300"
                        >
                          {item.domain}
                          <ArrowUpRight className="h-3 w-3 text-slate-400" />
                        </Link>
                      ) : (
                        item.domain
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {item.latestScan ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${gradeBadgeClasses(item.latestScan.grade)}`}
                        >
                          {item.latestScan.grade} · {item.latestScan.score}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not scanned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-zinc-300">
                      {item.latestScan?.tls.negotiatedGroup ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-zinc-400">
                      {item.latestScan?.authEdge.edgeProvider ?? 'Direct origin'}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={rescanningId === item.id}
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

      {/* 2. GitHub Action / CLI CBOM Snapshots + Trust Page Settings */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* CLI CBOM Panel */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Zero-Source-Code GitHub Action &amp; CBOM
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Run <code className="font-mono">@quantumtrust/cli</code> inside your CI. Only
                sanitized CycloneDX 1.6 JSON and SQL/Nginx lint findings are uploaded.
              </p>
            </div>
            <button
              type="button"
              disabled={rotatingKey}
              onClick={() => void handleRotateKey()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {organization.hasApiKey ? 'Rotate API key' : 'Generate API key'}
            </button>
          </div>

          {revealedKey ? (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                <span>Copy now — shown once (stored as SHA-256 hash only)</span>
                <button
                  type="button"
                  onClick={() => void copyKey()}
                  className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] text-emerald-800 shadow-2xs dark:bg-zinc-900 dark:text-emerald-200"
                >
                  {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey ? 'Copied' : 'Copy'}
                </button>
              </div>
              <code className="block break-all font-mono text-[11px] text-emerald-950 dark:text-emerald-100">
                {revealedKey}
              </code>
            </div>
          ) : null}

          <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] text-slate-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
{`npx @quantumtrust/cli scan . \\
  --out cbom.json \\
  --upload \\
  --token "$QUANTUMTRUST_API_KEY"`}
          </pre>

          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-zinc-800/80">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
              Uploaded CBOM Snapshots ({cbomSnapshots.length})
            </h3>
            {cbomSnapshots.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                No CI snapshots uploaded yet. Generate an API key above and run the CLI in your
                repo.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs dark:divide-zinc-800/80">
                {cbomSnapshots.map((snap) => (
                  <div key={snap.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                        {snap.repoName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                        {snap.commitSha ? snap.commitSha.slice(0, 8) : 'manual'} ·{' '}
                        {new Date(snap.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-amber-700 dark:text-amber-300">
                        {snap.quantumVulnerableCount} vuln
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-300">
                        {snap.quantumSafeCount} safe
                      </span>
                      <span className="text-slate-500 dark:text-zinc-400">
                        {snap.schemaLintFindings.length} lint
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Hosted Trust Page Configuration */}
        <form
          onSubmit={handleSaveTrustPage}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Hosted PQC Trust Page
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

          <div className="flex items-center justify-between pt-1">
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
      </section>
    </div>
  );
}
