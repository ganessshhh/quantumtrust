'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, FileSpreadsheet, Loader2, X } from 'lucide-react';
import { ALLOWED_FRAMEWORKS } from '@/lib/lead-schema';

interface AuditPackModalProps {
  domain: string;
  scanId: string;
}

export function AuditPackModal({ domain, scanId }: AuditPackModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [targetFramework, setTargetFramework] =
    useState<(typeof ALLOWED_FRAMEWORKS)[number]>('Multiple');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          companyName,
          domain,
          targetFramework,
          notes: notes.trim() || undefined,
          scanId,
          website,
        }),
      });

      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? 'Could not submit request. Please try again.');
        setIsSubmitting(false);
        return;
      }

      setSubmitted(true);
      setIsSubmitting(false);
    } catch {
      setError('Network error while submitting. Please try again.');
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {/* Report CTA Panel */}
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-6 dark:border-indigo-500/25 dark:bg-indigo-500/10 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <FileSpreadsheet className="h-4 w-4" />
            Founding Pilot · Procurement &amp; Engineering Evidence
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Need a CycloneDX 1.6 CBOM &amp; RFP Evidence Pack for {domain}?
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
            Go beyond external TLS checks: get origin-to-edge verification, SQL/Nginx PQC
            size-bloat checks, and audit-ready RFP answers mapped to NIST IR 8547, EU NIS2/DORA,
            or India RBI Q-SAFE — without ever uploading your source code.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setIsOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
        >
          Request Audit Pack
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* Modal Dialog */}
      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-pack-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#111114]">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h3
                  id="audit-pack-modal-title"
                  className="text-sm font-semibold text-slate-900 dark:text-zinc-100"
                >
                  Request Full PQC &amp; CBOM Audit Pack
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                  Linked report: {domain}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close modal"
                className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="space-y-4 p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                <div className="space-y-1">
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    Request received
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                    We linked this scan for <span className="font-mono">{domain}</span> and will
                    follow up at <span className="font-mono">{email}</span> with Founding Pilot
                    details and next steps.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 p-5">
                {/* Hidden honeypot field */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="lead-website">Website</label>
                  <input
                    id="lead-website"
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="lead-email"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Work email
                  </label>
                  <input
                    id="lead-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="cto@company.com"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="lead-company"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Company name
                  </label>
                  <input
                    id="lead-company"
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Fintech"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="lead-framework"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Primary compliance target
                  </label>
                  <select
                    id="lead-framework"
                    value={targetFramework}
                    onChange={(e) =>
                      setTargetFramework(
                        e.target.value as (typeof ALLOWED_FRAMEWORKS)[number]
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {ALLOWED_FRAMEWORKS.map((fw) => (
                      <option key={fw} value={fw}>
                        {fw}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="lead-notes"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    What are you trying to unblock? <span className="text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="lead-notes"
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Enterprise security questionnaire due next week, need CBOM + origin TLS verification."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                </div>

                {error ? (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                ) : null}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Sending…
                      </>
                    ) : (
                      'Request Founding Pilot'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
