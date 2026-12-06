'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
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
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { PqcGrade, ScanRecommendation } from '@pyss/pqc-scanner';
import type { DashboardWorkspaceData, DomainHistoryPoint } from '@/lib/org-store';

type DashboardTab = 'overview' | 'alerts' | 'ci' | 'trust' | 'billing';

const ALL_FRAMEWORKS = [
  'NIST IR 8547',
  'EU NIS2 / DORA',
  'India RBI Q-SAFE / CERT-In',
] as const;

const GH_ACTION_SNIPPET = `name: Pyss PQC CBOM Check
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

function ScoreSparkline({ points }: { points: DomainHistoryPoint[] }) {
  if (points.length < 2) {
    return (
      <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
        {points.length === 1 ? '1 scan' : '—'}
      </span>
    );
  }

  const width = 64;
  const height = 20;
  const padding = 2;
  const coords = points.map((pt, idx) => {
    const x = padding + (idx / (points.length - 1)) * (width - padding * 2);
    const clamped = Math.max(0, Math.min(100, pt.score));
    const y = height - padding - (clamped / 100) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const first = points[0]?.score ?? 0;
  const last = points[points.length - 1]?.score ?? 0;
  const delta = last - first;
  const stroke =
    delta > 0 ? '#10b981' : delta < 0 ? '#f43f5e' : '#6366f1';

  return (
    <div className="inline-flex items-center gap-1.5">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        aria-label={`Score history from ${first} to ${last}`}
      >
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords.join(' ')}
        />
      </svg>
      <span
        className={`font-mono text-[10px] font-medium tabular-nums ${
          delta > 0
            ? 'text-emerald-600 dark:text-emerald-400'
            : delta < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-400 dark:text-zinc-500'
        }`}
      >
        {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '0'}
      </span>
    </div>
  );
}

export function DashboardClient({
  initialData,
  userEmail,
}: {
  initialData: DashboardWorkspaceData;
  userEmail: string;
}) {
  const router = useRouter();
  const {
    organization,
    entitlements,
    domains,
    cbomSnapshots,
    trustPage,
    alertSettings,
    driftEvents,
    monitoringSchemaReady,
    billingPayments,
  } = initialData;

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  const isFreePlan = entitlements.tier === 'free';
  const domainCapReached = domains.length >= entitlements.maxDomains;

  // Domain controls
  const [newDomain, setNewDomain] = useState('');
  const [newDomainFreq, setNewDomainFreq] = useState<'daily' | 'weekly' | 'manual'>(
    entitlements.allowScheduledMonitoring ? 'daily' : 'manual'
  );
  const [newAssetType, setNewAssetType] = useState<'own' | 'vendor'>('own');
  const [newVendorLabel, setNewVendorLabel] = useState('');
  const [assetFilter, setAssetFilter] = useState<'all' | 'own' | 'vendor'>('all');
  const [addingDomain, setAddingDomain] = useState(false);

  // CT-log subdomain discovery controls
  const [discoverApex, setDiscoverApex] = useState('');
  const [discoveringSubdomains, setDiscoveringSubdomains] = useState(false);
  const [discoveredCandidates, setDiscoveredCandidates] = useState<
    Array<{ domain: string; alreadyMonitored: boolean }>
  >([]);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [addingCandidate, setAddingCandidate] = useState<string | null>(null);
  const [rescanningId, setRescanningId] = useState<string | null>(null);
  const [updatingFreqId, setUpdatingFreqId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rescanAllProgress, setRescanAllProgress] = useState<string | null>(null);
  const [domainError, setDomainError] = useState<string | null>(null);

  // Alert settings controls
  const [emailEnabled, setEmailEnabled] = useState(alertSettings.emailEnabled);
  const [alertEmail, setAlertEmail] = useState(alertSettings.alertEmail ?? userEmail);
  const [webhookUrl, setWebhookUrl] = useState(alertSettings.webhookUrl ?? '');
  const [alertOnMlKemLoss, setAlertOnMlKemLoss] = useState(alertSettings.alertOnMlKemLoss);
  const [alertOnScoreDrop, setAlertOnScoreDrop] = useState(alertSettings.alertOnScoreDrop);
  const [minScoreDrop, setMinScoreDrop] = useState(alertSettings.minScoreDrop);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);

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

  // Billing & refund request controls
  const [refundTargetPaymentId, setRefundTargetPaymentId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [refundMessage, setRefundMessage] = useState<string | null>(null);
  const [refundError, setRefundError] = useState<string | null>(null);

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
  const scheduledCount = useMemo(
    () =>
      domains.filter(
        (d) => d.monitorFrequency === 'daily' || d.monitorFrequency === 'weekly'
      ).length,
    [domains]
  );
  const regressionCount = useMemo(
    () => driftEvents.filter((e) => e.severity !== 'info').length,
    [driftEvents]
  );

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

  const ownCount = useMemo(() => domains.filter((d) => d.assetType !== 'vendor').length, [domains]);
  const vendorCount = useMemo(
    () => domains.filter((d) => d.assetType === 'vendor').length,
    [domains]
  );
  const visibleDomains = useMemo(() => {
    if (assetFilter === 'own') return domains.filter((d) => d.assetType !== 'vendor');
    if (assetFilter === 'vendor') return domains.filter((d) => d.assetType === 'vendor');
    return domains;
  }, [domains, assetFilter]);

  async function handleAddDomain(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newDomain.trim()) return;
    setDomainError(null);
    setAddingDomain(true);
    try {
      const res = await fetch('/api/org/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: newDomain.trim(),
          monitorFrequency: newDomainFreq,
          assetType: newAssetType,
          vendorLabel: newAssetType === 'vendor' ? newVendorLabel.trim() || undefined : undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setDomainError(data.error ?? 'Could not add domain.');
        setAddingDomain(false);
        return;
      }
      setNewDomain('');
      setNewVendorLabel('');
      setAddingDomain(false);
      router.refresh();
    } catch {
      setDomainError('Network error while adding domain.');
      setAddingDomain(false);
    }
  }

  async function handleDiscoverSubdomains(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!discoverApex.trim()) return;
    if (!entitlements.allowSubdomainDiscovery) {
      openUpgradeModal('Automated CT-log subdomain discovery starts on Starter ($24/mo).');
      return;
    }
    setDiscoverError(null);
    setDiscoveringSubdomains(true);
    try {
      const res = await fetch('/api/org/subdomains/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: discoverApex.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        candidates?: Array<{ domain: string; alreadyMonitored: boolean }>;
      } | null;
      if (!res.ok || !data?.ok) {
        setDiscoverError(data?.error ?? 'Could not discover subdomains.');
        setDiscoveringSubdomains(false);
        return;
      }
      setDiscoveredCandidates(data.candidates ?? []);
      if ((data.candidates ?? []).length === 0) {
        setDiscoverError('No public subdomains found in Certificate Transparency logs for that domain.');
      }
      setDiscoveringSubdomains(false);
    } catch {
      setDiscoverError('Network error querying CT logs.');
      setDiscoveringSubdomains(false);
    }
  }

  async function handleAddDiscoveredDomain(candidateDomain: string) {
    setDiscoverError(null);
    setAddingCandidate(candidateDomain);
    try {
      const res = await fetch('/api/org/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: candidateDomain,
          monitorFrequency: entitlements.allowScheduledMonitoring ? 'daily' : 'manual',
          assetType: 'own',
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setDiscoverError(data?.error ?? 'Could not add discovered domain.');
        setAddingCandidate(null);
        return;
      }
      setDiscoveredCandidates((prev) =>
        prev.map((c) => (c.domain === candidateDomain ? { ...c, alreadyMonitored: true } : c))
      );
      setAddingCandidate(null);
      router.refresh();
    } catch {
      setDiscoverError('Network error adding discovered domain.');
      setAddingCandidate(null);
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
    setDeletingId(id);
    try {
      const res = await fetch('/api/org/domains', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setDomainError(data?.error ?? 'Could not remove domain.');
      }
      setConfirmDeleteId(null);
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  async function handleFrequencyChange(id: string, monitorFrequency: 'daily' | 'weekly' | 'manual') {
    setDomainError(null);
    setUpdatingFreqId(id);
    try {
      const res = await fetch('/api/org/domains', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, monitorFrequency }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setDomainError(data?.error ?? 'Could not update monitoring schedule.');
      }
      router.refresh();
    } finally {
      setUpdatingFreqId(null);
    }
  }

  async function handleSaveAlerts(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAlertError(null);
    setAlertMessage(null);
    setSavingAlerts(true);
    try {
      const res = await fetch('/api/org/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailEnabled,
          alertEmail: alertEmail.trim(),
          webhookUrl: webhookUrl.trim(),
          alertOnMlKemLoss,
          alertOnScoreDrop,
          minScoreDrop: Number(minScoreDrop),
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setAlertError(data?.error ?? 'Failed to save alert settings.');
        setSavingAlerts(false);
        return;
      }
      setAlertMessage('Alert settings saved.');
      setSavingAlerts(false);
      router.refresh();
    } catch {
      setAlertError('Network error while saving alert settings.');
      setSavingAlerts(false);
    }
  }

  async function handleSendTestAlert() {
    setAlertError(null);
    setAlertMessage(null);
    setTestingAlert(true);
    try {
      const res = await fetch('/api/org/alerts/test', { method: 'POST' });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        notifiedEmail?: boolean;
        notifiedWebhook?: boolean;
      } | null;
      if (!res.ok || !data?.ok) {
        setAlertError(data?.error ?? 'Test alert failed.');
        setTestingAlert(false);
        return;
      }
      const channels = [
        data.notifiedEmail ? 'email' : null,
        data.notifiedWebhook ? 'webhook' : null,
      ]
        .filter(Boolean)
        .join(' & ');
      setAlertMessage(`Test alert delivered via ${channels}.`);
      setTestingAlert(false);
    } catch {
      setAlertError('Network error while sending test alert.');
      setTestingAlert(false);
    }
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

  function openUpgradeModal(_reason?: string) {
    void _reason;
    router.push('/pricing');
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

  async function handleSubmitRefundRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRefundError(null);
    setRefundMessage(null);
    setSubmittingRefund(true);
    try {
      const res = await fetch('/api/billing/refund-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId: refundTargetPaymentId ?? undefined,
          reason: refundReason.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        requestId?: string;
        paymentId?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setRefundError(data?.error ?? 'Could not submit refund request.');
        setSubmittingRefund(false);
        return;
      }
      setRefundMessage(
        `Refund request received for ${data.paymentId ?? 'your payment'} (Ref: ${data.requestId ?? 'logged'}). Eligible 7-day refunds settle via Razorpay in 5–7 business days.`
      );
      setRefundReason('');
      setRefundTargetPaymentId(null);
      setSubmittingRefund(false);
      router.refresh();
    } catch {
      setRefundError('Network error submitting refund request.');
      setSubmittingRefund(false);
    }
  }

  const tabs: Array<{ id: DashboardTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview & Domains', count: domains.length },
    { id: 'alerts', label: 'Monitoring & Alerts', count: driftEvents.length },
    { id: 'ci', label: 'CI/CD & CBOM', count: cbomSnapshots.length },
    { id: 'trust', label: 'Trust Page & Exports' },
    { id: 'billing', label: 'Billing & Refunds', count: billingPayments.length || undefined },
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
              {entitlements.label}
            </span>
            <span className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              {domains.length}/{entitlements.maxDomains} endpoints
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-zinc-400">
            {userEmail} · /trust/{organization.slug}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFreePlan ? (
            <button
              type="button"
              onClick={() => openUpgradeModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Upgrade to Pro
            </button>
          ) : null}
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
            <div className="text-xs text-slate-500 dark:text-zinc-400">Automated Monitoring</div>
            <div className="text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
              {scheduledCount}/{domains.length} active
            </div>
            <p className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
              {regressionCount > 0
                ? `${regressionCount} regression alert${regressionCount === 1 ? '' : 's'} logged`
                : latestCbom
                  ? `0 regressions · ${latestCbom.quantumSafeCount} CI safe`
                  : 'Daily 06:00 UTC drift checks'}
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
                <form onSubmit={handleAddDomain} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="api.yourcompany.com"
                    disabled={addingDomain}
                    className="w-44 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:w-52"
                  />
                  <select
                    aria-label="Asset type"
                    value={newAssetType}
                    onChange={(e) => {
                      const val = e.target.value as 'own' | 'vendor';
                      if (val === 'vendor' && !entitlements.allowVendorTracking) {
                        openUpgradeModal('Third-party vendor risk tracking requires the Pro plan.');
                        return;
                      }
                      setNewAssetType(val);
                    }}
                    disabled={addingDomain}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <option value="own">Own Fleet</option>
                    <option value="vendor">
                      {entitlements.allowVendorTracking ? 'Vendor' : 'Vendor (Pro)'}
                    </option>
                  </select>
                  {newAssetType === 'vendor' ? (
                    <input
                      type="text"
                      value={newVendorLabel}
                      onChange={(e) => setNewVendorLabel(e.target.value)}
                      placeholder="Vendor name (e.g. Stripe)"
                      maxLength={80}
                      disabled={addingDomain}
                      className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  ) : null}
                  <select
                    aria-label="Monitoring frequency"
                    value={newDomainFreq}
                    onChange={(e) => {
                      const val = e.target.value as 'daily' | 'weekly' | 'manual';
                      if (!entitlements.allowScheduledMonitoring && val !== 'manual') {
                        openUpgradeModal(
                          'Automated daily & weekly cron scans start on the Starter plan ($24/mo).'
                        );
                        return;
                      }
                      setNewDomainFreq(val);
                    }}
                    disabled={addingDomain}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <option value="daily">
                      {entitlements.allowScheduledMonitoring ? 'Daily' : 'Daily (Starter)'}
                    </option>
                    <option value="weekly">
                      {entitlements.allowScheduledMonitoring ? 'Weekly' : 'Weekly (Starter)'}
                    </option>
                    <option value="manual">Manual</option>
                  </select>
                  {domainCapReached ? (
                    <button
                      type="button"
                      onClick={() =>
                        openUpgradeModal(
                          `Your ${entitlements.label} plan includes up to ${entitlements.maxDomains} monitored endpoints. Upgrade to Starter (10) or Pro (50).`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Upgrade ({domains.length}/{entitlements.maxDomains})
                    </button>
                  ) : (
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
                  )}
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

            {domains.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/50 px-6 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/30">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${domains.length})` },
                      { id: 'own', label: `Own Fleet (${ownCount})` },
                      { id: 'vendor', label: `External Vendors (${vendorCount})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setAssetFilter(pill.id)}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                        assetFilter === pill.id
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950'
                          : 'text-slate-600 hover:bg-slate-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                  NIS2 / RBI third-party supply-chain tracking
                </span>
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
                      <th className="px-4 py-2.5 font-medium">Trend</th>
                      <th className="px-4 py-2.5 font-medium">Key Exchange</th>
                      <th className="px-4 py-2.5 font-medium">Schedule</th>
                      <th className="px-6 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {visibleDomains.map((item) => (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-zinc-900/50"
                      >
                        <td className="px-6 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.latestScan ? (
                              <Link
                                href={`/report/${item.latestScan.id}`}
                                className="inline-flex items-center gap-1 font-mono font-medium text-slate-900 hover:text-emerald-600 dark:text-zinc-100 dark:hover:text-emerald-400"
                              >
                                {item.domain}
                                <ArrowUpRight className="h-3 w-3 text-slate-400" />
                              </Link>
                            ) : (
                              <span className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                                {item.domain}
                              </span>
                            )}
                            {item.assetType === 'vendor' ? (
                              <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-sky-700 dark:text-sky-300">
                                Vendor{item.vendorLabel ? `: ${item.vendorLabel}` : ''}
                              </span>
                            ) : null}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                            {item.latestScan?.authEdge.edgeProvider ?? 'Direct origin'}
                            {item.latestScan?.tls.resolvedIp
                              ? ` · ${item.latestScan.tls.resolvedIp}`
                              : ''}
                          </div>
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
                        <td className="px-4 py-3">
                          <ScoreSparkline points={item.scoreHistory} />
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {item.latestScan ? (
                            <div>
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
                              <div className="text-[10px] text-slate-400 tabular-nums dark:text-zinc-500">
                                {item.latestScan.tls.totalCertChainBytes.toLocaleString()} B ·{' '}
                                {item.latestScan.authEdge.hstsEnabled ? 'HSTS' : 'No HSTS'}
                              </div>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Schedule for ${item.domain}`}
                            value={item.monitorFrequency}
                            disabled={updatingFreqId === item.id}
                            onChange={(e) => {
                              const val = e.target.value as 'daily' | 'weekly' | 'manual';
                              if (!entitlements.allowScheduledMonitoring && val !== 'manual') {
                                openUpgradeModal(
                                  'Automated daily & weekly cron scans require the Pro plan.'
                                );
                                return;
                              }
                              void handleFrequencyChange(item.id, val);
                            }}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-700 outline-none focus:border-indigo-500 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                          >
                            <option value="daily">
                              {entitlements.allowScheduledMonitoring ? 'Daily' : 'Daily (Starter)'}
                            </option>
                            <option value="weekly">
                              {entitlements.allowScheduledMonitoring ? 'Weekly' : 'Weekly (Starter)'}
                            </option>
                            <option value="manual">Manual</option>
                          </select>
                          {item.lastCheckedAt ? (
                            <div className="mt-0.5 font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                              {new Date(item.lastCheckedAt).toLocaleDateString()}
                            </div>
                          ) : null}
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
                            {confirmDeleteId === item.id ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[11px]">
                                <span className="font-medium text-rose-700 dark:text-rose-300">
                                  Remove?
                                </span>
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => void handleDeleteDomain(item.id)}
                                  className="rounded bg-rose-600 px-1.5 py-0.5 font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                                >
                                  {deletingId === item.id ? '…' : 'Yes'}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded px-1.5 py-0.5 font-medium text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Remove ${item.domain}`}
                                title={`Remove ${item.domain}`}
                                className="rounded-md border border-slate-200 p-1 text-slate-400 transition hover:border-rose-200 hover:text-rose-600 dark:border-zinc-800 dark:hover:border-rose-500/30 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* On-Demand CT-Log Subdomain Discovery */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Subdomain &amp; Shadow API Discovery (CT Logs)
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Query public Certificate Transparency logs to surface forgotten{' '}
                  <code className="font-mono">staging.</code>, <code className="font-mono">api.</code>,
                  or <code className="font-mono">vpn.</code> endpoints (capped to top 25 candidates).
                </p>
              </div>
              <form
                onSubmit={(e) => void handleDiscoverSubdomains(e)}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={discoverApex}
                  onChange={(e) => setDiscoverApex(e.target.value)}
                  placeholder="yourcompany.com"
                  disabled={discoveringSubdomains}
                  className="w-44 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  disabled={discoveringSubdomains}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                >
                  {discoveringSubdomains ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  {entitlements.allowSubdomainDiscovery
                    ? discoveringSubdomains
                      ? 'Querying CT…'
                      : 'Discover'
                    : 'Discover (Starter)'}
                </button>
              </form>
            </div>

            {discoverError ? (
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                {discoverError}
              </p>
            ) : null}

            {discoveredCandidates.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-zinc-800/80">
                {discoveredCandidates.map((c) => (
                  <div
                    key={c.domain}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <span>{c.domain}</span>
                    {c.alreadyMonitored ? (
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        tracked
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={addingCandidate !== null || domainCapReached}
                        onClick={() => void handleAddDiscoveredDomain(c.domain)}
                        className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 dark:bg-emerald-500 dark:text-zinc-950"
                      >
                        {addingCandidate === c.domain ? '…' : '+ Add'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : null}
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

      {/* TAB 2: Automated Monitoring & Drift Alerts */}
      {activeTab === 'alerts' ? (
        <div className="space-y-6">
          {!monitoringSchemaReady ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <strong>Database migration pending:</strong> Run{' '}
              <code className="font-mono">supabase/migrations/20261205_monitoring_alerts.sql</code>{' '}
              in your Supabase SQL Editor to enable saving custom alert rules and storing drift
              history.
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Alert Channels & Thresholds */}
            <form
              onSubmit={handleSaveAlerts}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] lg:col-span-5"
            >
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Drift Alert Channels
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Scheduled checks run daily at 06:00 UTC. Get notified immediately if hybrid
                  ML-KEM breaks or your PQC score drops.
                </p>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-200">
                <span>Email drift notifications</span>
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                />
              </label>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Alert email recipient
                </label>
                <input
                  type="email"
                  value={alertEmail}
                  disabled={!emailEnabled}
                  onChange={(e) => setAlertEmail(e.target.value)}
                  placeholder="security@company.com"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Slack / Discord / Custom Webhook URL
                  </label>
                  {!entitlements.allowWebhookAlerts ? (
                    <button
                      type="button"
                      onClick={() =>
                        openUpgradeModal(
                          'Slack, Discord, and custom HTTPS drift webhooks are included on the Pro plan.'
                        )
                      }
                      className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
                    >
                      Pro · Unlock
                    </button>
                  ) : null}
                </div>
                <input
                  type="url"
                  value={webhookUrl}
                  disabled={!entitlements.allowWebhookAlerts}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://hooks.slack.com/services/..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  HTTPS public endpoints only (SSRF-protected). Compatible with Slack Incoming
                  Webhooks &amp; Discord <code className="font-mono">/slack</code> webhooks.
                </p>
              </div>

              <div className="space-y-2 border-t border-slate-200/80 pt-3 dark:border-zinc-800">
                <span className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Trigger conditions
                </span>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={alertOnMlKemLoss}
                    onChange={(e) => setAlertOnMlKemLoss(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                  />
                  Alert if Hybrid ML-KEM (X25519MLKEM768) drops
                </label>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-zinc-300">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={alertOnScoreDrop}
                      onChange={(e) => setAlertOnScoreDrop(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                    />
                    Alert when score drops by &ge;
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    disabled={!alertOnScoreDrop}
                    value={minScoreDrop}
                    onChange={(e) => setMinScoreDrop(Number(e.target.value) || 5)}
                    className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-center font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  <span>pts</span>
                </div>
              </div>

              {alertError ? (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{alertError}</p>
              ) : null}
              {alertMessage ? (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {alertMessage}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={testingAlert || savingAlerts}
                  onClick={() => void handleSendTestAlert()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {testingAlert ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Send test alert
                </button>
                <button
                  type="submit"
                  disabled={savingAlerts}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  {savingAlerts ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Save settings
                </button>
              </div>
            </form>

            {/* Right: Drift & Compliance Timeline */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114] lg:col-span-7">
              <div className="border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Drift &amp; Compliance Audit Log ({driftEvents.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                  Every regression and PQC remediation milestone detected across automated &amp;
                  manual scans.
                </p>
              </div>

              {driftEvents.length === 0 ? (
                <div className="p-8 text-center">
                  <ShieldCheck className="mx-auto h-7 w-7 text-emerald-500/70" />
                  <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    No PQC drift events detected yet
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-zinc-400">
                    When daily scheduled checks or manual rescans detect a change in hybrid ML-KEM
                    support, grade, or certificate size, it is logged here as immutable compliance
                    evidence.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {driftEvents.map((ev) => (
                    <div key={ev.id} className="space-y-1.5 px-6 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                              ev.severity === 'critical'
                                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                                : ev.severity === 'warning'
                                  ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                            }`}
                          >
                            {ev.severity}
                          </span>
                          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {ev.domain}
                          </span>
                          {ev.scoreBefore !== null && ev.scoreAfter !== null ? (
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-zinc-400">
                              {ev.scoreBefore} &rarr; {ev.scoreAfter}
                            </span>
                          ) : null}
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-zinc-400">{ev.summary}</p>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[10px]">
                        {ev.notifiedEmail ? (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                            Email sent
                          </span>
                        ) : null}
                        {ev.notifiedWebhook ? (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                            Webhook sent
                          </span>
                        ) : null}
                        {ev.currentScanId ? (
                          <Link
                            href={`/report/${ev.currentScanId}`}
                            className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Inspect report
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB 3: CI/CD & CBOM */}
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
                <span>Drop into `.github/workflows/pyss-pqc.yml`</span>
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
                as <code className="font-mono">PYSS_API_KEY</code>, and push a commit.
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
              {entitlements.allowPdfAuditPack ? (
                <a
                  href="/api/exports/rfp-pack?scope=org&format=pdf"
                  download
                  className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs font-medium text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-zinc-100 dark:hover:border-indigo-400/60"
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      <strong className="block">Executive PDF Readiness Certificate</strong>
                      <span className="text-[11px] font-normal text-slate-600 dark:text-zinc-400">
                        Boardroom &amp; procurement PDF audit pack
                      </span>
                    </span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-indigo-500" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    openUpgradeModal(
                      'Organization-wide Executive PDF Readiness Certificates are included on the Pro plan.'
                    )
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-dashed border-indigo-300 bg-indigo-50/40 px-4 py-3 text-left text-xs font-medium text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/5 dark:text-zinc-100"
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      <strong className="flex items-center gap-1.5">
                        Executive PDF Readiness Certificate
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                          Pro
                        </span>
                      </strong>
                      <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                        Boardroom &amp; procurement PDF audit pack
                      </span>
                    </span>
                  </span>
                  <Lock className="h-3.5 w-3.5 text-indigo-500" />
                </button>
              )}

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
                  onChange={(e) => {
                    if (e.target.checked && !entitlements.allowPublicTrustPage) {
                      openUpgradeModal(
                        'Publishing a live public Trust Center (/trust/your-company) requires the Pro plan.'
                      );
                      return;
                    }
                    setIsPublic(e.target.checked);
                  }}
                  className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                />
                Publicly visible
                {!entitlements.allowPublicTrustPage ? (
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    Pro
                  </span>
                ) : null}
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

      {/* =====================================================================
          TAB 5: BILLING & REFUNDS
         ===================================================================== */}
      {activeTab === 'billing' ? (
        <div className="space-y-6">
          {/* Plan Summary */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111114] sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Current Workspace Plan
              </div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                {entitlements.label} ({domains.length}/{entitlements.maxDomains} domains)
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Razorpay orders are one-time passes with no automatic recurring charges. Covered by
                our{' '}
                <Link
                  href="/refunds"
                  className="font-medium text-emerald-600 underline dark:text-emerald-400"
                >
                  7-day refund policy
                </Link>
                .
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
              >
                Compare plans
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/refunds"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Refund policy
              </Link>
            </div>
          </div>

          {refundMessage ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
              {refundMessage}
            </div>
          ) : null}
          {refundError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {refundError}
            </div>
          ) : null}

          {/* Payment Receipts */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Payment Receipts &amp; Refund Requests
              </h3>
              <a
                href="mailto:support@pyss.site"
                className="font-mono text-[11px] text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              >
                support@pyss.site
              </a>
            </div>

            {billingPayments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                      <th className="px-6 py-2.5 font-medium">Payment ID</th>
                      <th className="px-4 py-2.5 font-medium">Plan</th>
                      <th className="px-4 py-2.5 font-medium">Amount</th>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-6 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {billingPayments.map((payment) => {
                      const majorAmount = (payment.amountMinor / 100).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      });
                      const symbol = payment.currency === 'USD' ? '$' : '₹';
                      return (
                        <tr key={payment.id} className="text-slate-700 dark:text-zinc-300">
                          <td className="px-6 py-3 font-mono text-[11px] font-medium text-slate-900 dark:text-zinc-100">
                            {payment.razorpayPaymentId}
                          </td>
                          <td className="px-4 py-3 font-mono uppercase">{payment.planId}</td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {symbol}
                            {majorAmount} {payment.currency}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                            {new Date(payment.createdAt).toLocaleDateString('en-US', {
                              dateStyle: 'medium',
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                payment.status === 'paid'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                                  : payment.status === 'refund_requested'
                                    ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                              }`}
                            >
                              {payment.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-right">
                            {payment.status === 'paid' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundTargetPaymentId(payment.razorpayPaymentId);
                                  setRefundError(null);
                                  setRefundMessage(null);
                                }}
                                className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300"
                              >
                                Request refund
                              </button>
                            ) : payment.razorpayRefundId ? (
                              <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                                {payment.razorpayRefundId}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400 dark:text-zinc-500">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : organization.billingCustomerId &&
              organization.billingCustomerId.startsWith('pay_') ? (
              <div className="flex flex-col justify-between gap-3 p-6 sm:flex-row sm:items-center">
                <div className="space-y-1 text-xs">
                  <div className="font-medium text-slate-900 dark:text-zinc-100">
                    Latest Razorpay payment reference:{' '}
                    <code className="font-mono">{organization.billingCustomerId}</code>
                  </div>
                  <p className="text-slate-500 dark:text-zinc-400">
                    Need a refund within 7 days? Submit a request below or email support@pyss.site.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRefundTargetPaymentId(organization.billingCustomerId);
                    setRefundError(null);
                    setRefundMessage(null);
                  }}
                  className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-zinc-700 dark:text-zinc-200"
                >
                  Request refund
                </button>
              </div>
            ) : (
              <div className="p-6 text-xs text-slate-500 dark:text-zinc-400">
                No paid Razorpay transactions recorded for this workspace yet. Upgrade anytime from{' '}
                <Link
                  href="/pricing"
                  className="font-medium text-emerald-600 underline dark:text-emerald-400"
                >
                  Compare Plans
                </Link>
                .
              </div>
            )}

            {/* Inline Refund Request Form */}
            {refundTargetPaymentId ? (
              <form
                onSubmit={(e) => void handleSubmitRefundRequest(e)}
                className="space-y-3 border-t border-slate-200/80 bg-slate-50/70 p-6 dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    Request refund for{' '}
                    <code className="font-mono text-emerald-600 dark:text-emerald-400">
                      {refundTargetPaymentId}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRefundTargetPaymentId(null)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
                <textarea
                  rows={2}
                  required
                  minLength={3}
                  maxLength={500}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Briefly let us know why you'd like a refund (e.g., not needed right now, duplicate payment)…"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Eligible 7-day refunds settle via Razorpay in 5–7 business days and revert the
                    workspace to Free.
                  </span>
                  <button
                    type="submit"
                    disabled={submittingRefund}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                  >
                    {submittingRefund ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Submit refund request
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
