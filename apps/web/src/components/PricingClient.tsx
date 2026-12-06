'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, CreditCard, Loader2, Minus } from 'lucide-react';
import type { PlanTier } from '@/lib/plans';

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  handler: (response: RazorpayCheckoutResponse) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

type PaidCheckoutPlan = 'starter' | 'pro' | 'team' | 'audit_sprint';

interface PricingClientProps {
  isSignedIn: boolean;
  currentTier: PlanTier | null;
  razorpayEnabled: boolean;
}

const COMPARE_ROWS: Array<{
  feature: string;
  free: string | boolean;
  starter: string | boolean;
  pro: string | boolean;
  team: string | boolean;
}> = [
  {
    feature: 'Public single-domain scans & playbooks',
    free: 'Unlimited',
    starter: 'Unlimited',
    pro: 'Unlimited',
    team: 'Unlimited',
  },
  {
    feature: 'Monitored domains in Dashboard',
    free: 'Up to 2',
    starter: 'Up to 10',
    pro: 'Up to 50',
    team: 'Up to 100',
  },
  {
    feature: 'Automated daily & weekly cron scans',
    free: false,
    starter: true,
    pro: true,
    team: true,
  },
  {
    feature: 'Email, Slack, Discord & custom webhooks',
    free: false,
    starter: true,
    pro: true,
    team: true,
  },
  {
    feature: 'CT-log subdomain discovery',
    free: false,
    starter: true,
    pro: true,
    team: true,
  },
  {
    feature: 'Third-party vendor risk tracking',
    free: false,
    starter: false,
    pro: true,
    team: true,
  },
  {
    feature: 'CI/CD CycloneDX CBOM CLI & uploads',
    free: 'Local CLI',
    starter: 'Local CLI',
    pro: 'Synced',
    team: 'Synced',
  },
  {
    feature: 'Org-wide Executive PDF & RFP CSV packs',
    free: false,
    starter: false,
    pro: true,
    team: true,
  },
  {
    feature: 'Published Trust Page (/trust/company)',
    free: 'Draft only',
    starter: 'Draft only',
    pro: true,
    team: true,
  },
  {
    feature: 'Audit history & SHA-256 export digests',
    free: false,
    starter: true,
    pro: true,
    team: '12-month trail',
  },
];

function CellValue({ value }: { value: string | boolean }) {
  if (value === true) {
    return <Check className="mx-auto h-4 w-4 text-emerald-500" aria-label="Included" />;
  }
  if (value === false) {
    return (
      <Minus
        className="mx-auto h-4 w-4 text-zinc-300 dark:text-zinc-700"
        aria-label="Not included"
      />
    );
  }
  return <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300">{value}</span>;
}

export function PricingClient({
  isSignedIn,
  currentTier,
  razorpayEnabled,
}: PricingClientProps) {
  const router = useRouter();
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [payingPlan, setPayingPlan] = useState<PaidCheckoutPlan | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Quiet invoice fallback
  const [invoicePlan, setInvoicePlan] = useState<PaidCheckoutPlan>('pro');
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const [sendingInvoice, setSendingInvoice] = useState(false);

  async function startCheckout(planId: PaidCheckoutPlan) {
    if (!isSignedIn) {
      router.push('/login?next=/pricing');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setPayingPlan(planId);

    try {
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        setErrorMessage('Could not load Razorpay Checkout. Check your connection and try again.');
        setPayingPlan(null);
        return;
      }

      const orderRes = await fetch('/api/billing/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId, currency }),
      });

      const orderData = (await orderRes.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        planTitle?: string;
        prefill?: { name?: string; email?: string };
      } | null;

      if (
        !orderRes.ok ||
        !orderData?.ok ||
        !orderData.keyId ||
        !orderData.orderId ||
        !orderData.amount
      ) {
        setErrorMessage(orderData?.error ?? 'Could not start checkout.');
        setPayingPlan(null);
        return;
      }

      const checkout = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency ?? currency,
        name: 'Pyss',
        description: orderData.planTitle ?? 'Pyss Plan Upgrade',
        order_id: orderData.orderId,
        prefill: orderData.prefill,
        theme: { color: '#10b981' },
        modal: {
          ondismiss: () => setPayingPlan(null),
        },
        handler: (response) => {
          void (async () => {
            try {
              const verifyRes = await fetch('/api/billing/razorpay/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(response),
              });
              const verifyData = (await verifyRes.json().catch(() => null)) as {
                ok?: boolean;
                error?: string;
              } | null;

              if (!verifyRes.ok || !verifyData?.ok) {
                setErrorMessage(
                  verifyData?.error ?? 'Payment received, but verification failed. Contact support.'
                );
                setPayingPlan(null);
                return;
              }

              setStatusMessage('Payment verified! Your plan is active — opening your dashboard…');
              setPayingPlan(null);
              router.push('/dashboard');
              router.refresh();
            } catch {
              setErrorMessage('Network error verifying payment.');
              setPayingPlan(null);
            }
          })();
        },
      });

      checkout.open();
    } catch {
      setErrorMessage('Network error starting checkout.');
      setPayingPlan(null);
    }
  }

  async function submitInvoiceRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isSignedIn) {
      router.push('/login?next=/pricing');
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setSendingInvoice(true);
    try {
      const res = await fetch('/api/org/upgrade-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestedPlan: invoicePlan,
          notes: invoiceNotes.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setErrorMessage(data?.error ?? 'Could not submit invoice request.');
        setSendingInvoice(false);
        return;
      }
      setStatusMessage('Invoice request received! We will follow up by email shortly.');
      setInvoiceNotes('');
      setSendingInvoice(false);
    } catch {
      setErrorMessage('Network error submitting request.');
      setSendingInvoice(false);
    }
  }

  const tiers = [
    {
      id: 'free' as const,
      name: 'Free',
      price: currency === 'USD' ? '$0' : '₹0',
      subPrice: 'Free forever',
      summary: 'Single scans, playbooks & 2 domains.',
      highlights: [
        'Unlimited public scans',
        'Stack remediation playbooks',
        '2 monitored domains',
        'Single-scan PDF & CSV',
      ],
    },
    {
      id: 'starter' as const,
      name: 'Starter',
      price: currency === 'USD' ? '$24' : '₹1,999',
      subPrice: currency === 'USD' ? '/ month · ₹1,999 INR' : '/ month · $24 USD',
      summary: 'Daily DevOps monitoring & subdomain discovery.',
      highlights: [
        '10 monitored domains',
        'Daily & weekly cron scans',
        'Email, Slack & Discord alerts',
        'CT-log subdomain discovery',
      ],
    },
    {
      id: 'pro' as const,
      name: 'Pro',
      price: currency === 'USD' ? '$99' : '₹8,299',
      subPrice: currency === 'USD' ? '/ month · ₹8,299 INR' : '/ month · $99 USD',
      summary: 'Full audit packs, vendor risk & Trust Page.',
      highlighted: true,
      highlights: [
        '50 monitored domains',
        'Third-party vendor risk tracking',
        'CI CBOM sync & Executive PDFs',
        'Published /trust/ company page',
      ],
    },
    {
      id: 'team' as const,
      name: 'Enterprise',
      price: currency === 'USD' ? '$349' : '₹29,299',
      subPrice: currency === 'USD' ? '/ month · ₹29,299 INR' : '/ month · $349 USD',
      summary: 'Large fleets & 12-month audit trail.',
      highlights: [
        '100 monitored domains',
        'Everything in Pro',
        '12-month audit history',
        'Priority migration review',
      ],
    },
  ];

  return (
    <div className="space-y-12">
      {/* Header + Currency Switcher */}
      <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="space-y-2">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
            Compare Plans
          </div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
            Start free. Scale when you monitor.
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Instant INR activation via UPI, Google Pay, Cards, or Net Banking · USD/international
            via invoice ·{' '}
            <Link
              href="/refunds"
              className="font-medium text-emerald-600 underline dark:text-emerald-400"
            >
              7-day refund policy
            </Link>
            .
          </p>
        </div>

        <div className="inline-flex shrink-0 rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#121215]">
          <button
            type="button"
            onClick={() => setCurrency('INR')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              currency === 'INR'
                ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            INR (₹) · UPI / Cards
          </button>
          <button
            type="button"
            onClick={() => setCurrency('USD')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              currency === 'USD'
                ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            USD ($)
          </button>
        </div>
      </section>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {errorMessage}
        </div>
      ) : null}

      {statusMessage ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {statusMessage}
        </div>
      ) : null}

      {/* 4 Plan Cards */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {tiers.map((tier) => {
          const isCurrent = isSignedIn && currentTier === tier.id;
          const isPayingThis = payingPlan === tier.id;

          return (
            <div
              key={tier.id}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                tier.highlighted
                  ? 'border-emerald-500/80 bg-white dark:bg-[#121215]'
                  : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                    {tier.name}
                  </h2>
                  {isCurrent ? (
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                      Current
                    </span>
                  ) : tier.highlighted ? (
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                      Audit Pack
                    </span>
                  ) : null}
                </div>

                <div>
                  <div className="text-3xl font-bold tracking-tight text-zinc-950 tabular-nums dark:text-white">
                    {tier.price}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {tier.subPrice}
                  </div>
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-400">{tier.summary}</p>

                <ul className="space-y-2 border-t border-zinc-200/80 pt-4 text-xs text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
                  {tier.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                {tier.id === 'free' ? (
                  <Link
                    href={isSignedIn ? '/dashboard' : '/login'}
                    className="inline-flex w-full items-center justify-center rounded-lg border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-white/5"
                  >
                    {isSignedIn ? 'Open dashboard' : 'Start free'}
                  </Link>
                ) : isCurrent ? (
                  <Link
                    href="/dashboard"
                    className="inline-flex w-full items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    Active on workspace
                  </Link>
                ) : razorpayEnabled ? (
                  <button
                    type="button"
                    disabled={payingPlan !== null}
                    onClick={() => void startCheckout(tier.id)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60 ${
                      tier.highlighted
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400'
                        : 'border border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-transparent dark:text-white dark:hover:bg-white/5'
                    }`}
                  >
                    {isPayingThis ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5" />
                    )}
                    {isPayingThis
                      ? 'Opening checkout…'
                      : isSignedIn
                        ? `Pay ${tier.price}`
                        : 'Sign in to upgrade'}
                  </button>
                ) : (
                  <Link
                    href={isSignedIn ? '#invoice' : '/login?next=/pricing'}
                    className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                  >
                    Request {tier.name}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* One-Time 1-Week Audit Sprint Strip */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-6 py-5 dark:border-zinc-800 dark:bg-[#121215] sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            One-time sprint
          </div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            1-Week Audit Pack Sprint — {currency === 'USD' ? '$975' : '₹81,999'} flat
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Scope: up to 50 domains, 1 CI CBOM setup review, Executive PDF pack &amp; 30 days of
            Pro. Refundable in full before kickoff.
          </p>
        </div>
        <button
          type="button"
          disabled={payingPlan !== null}
          onClick={() => void startCheckout('audit_sprint')}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
        >
          {payingPlan === 'audit_sprint' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CreditCard className="h-3.5 w-3.5" />
          )}
          {isSignedIn
            ? `Book Sprint (${currency === 'USD' ? '$975' : '₹81,999'})`
            : 'Sign in to book'}
        </button>
      </section>

      {/* Full Side-by-Side Feature Comparison Table */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
        <div className="border-b border-zinc-200/80 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Feature comparison</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 bg-zinc-50/70 font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                <th className="px-6 py-3 font-medium">Feature</th>
                <th className="px-3 py-3 text-center font-medium">Free</th>
                <th className="px-3 py-3 text-center font-medium">Starter</th>
                <th className="px-3 py-3 text-center font-medium text-emerald-600 dark:text-emerald-400">
                  Pro
                </th>
                <th className="px-6 py-3 text-center font-medium">Enterprise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {COMPARE_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="px-6 py-3 font-medium text-zinc-800 dark:text-zinc-200">
                    {row.feature}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <CellValue value={row.free} />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <CellValue value={row.starter} />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <CellValue value={row.pro} />
                  </td>
                  <td className="px-6 py-3 text-center">
                    <CellValue value={row.team} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quiet Optional Invoice Request */}
      <details
        id="invoice"
        className="rounded-xl border border-zinc-200 bg-white px-6 py-4 text-xs dark:border-zinc-800 dark:bg-[#121215]"
      >
        <summary className="cursor-pointer font-medium text-zinc-700 dark:text-zinc-300">
          Need an international USD invoice, GST invoice, or bank transfer?
        </summary>
        <form onSubmit={submitInvoiceRequest} className="mt-4 grid gap-3 sm:grid-cols-3">
          <select
            value={invoicePlan}
            onChange={(e) => setInvoicePlan(e.target.value as PaidCheckoutPlan)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="starter">Starter ($24/mo · ₹1,999)</option>
            <option value="pro">Pro ($99/mo · ₹8,299)</option>
            <option value="team">Enterprise ($349/mo · ₹29,299)</option>
            <option value="audit_sprint">1-Week Audit Sprint ($975 · ₹81,999)</option>
          </select>
          <input
            type="text"
            value={invoiceNotes}
            onChange={(e) => setInvoiceNotes(e.target.value)}
            placeholder="Billing notes or GST/VAT info (optional)"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={sendingInvoice}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          >
            {sendingInvoice ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Request invoice
          </button>
        </form>
      </details>

      {/* Billing Policy & Support Strip */}
      <p className="text-center font-mono text-[11px] text-zinc-500 dark:text-zinc-500">
        No surprise auto-renewals · 7-day refund window (
        <Link href="/refunds" className="text-emerald-600 underline dark:text-emerald-400">
          Refund Policy
        </Link>
        ) ·{' '}
        <Link href="/terms" className="underline hover:text-zinc-700 dark:hover:text-zinc-300">
          Terms
        </Link>{' '}
        ·{' '}
        <Link href="/privacy" className="underline hover:text-zinc-700 dark:hover:text-zinc-300">
          Privacy
        </Link>{' '}
        · Support:{' '}
        <a
          href="mailto:support@pyss.site"
          className="underline hover:text-zinc-700 dark:hover:text-zinc-300"
        >
          support@pyss.site
        </a>{' '}
        (1 business day reply)
      </p>
    </div>
  );
}
