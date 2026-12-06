'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Check,
  Code2,
  Download,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  Trash2,
} from 'lucide-react';

interface ReportActionsProps {
  domain: string;
  reportId: string;
  canDelete?: boolean;
}

export function ReportActions({
  domain,
  reportId,
  canDelete = false,
}: ReportActionsProps) {
  const router = useRouter();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function copyPermalink() {
    const url = `${window.location.origin}/report/${reportId}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function copyBadgeMarkdown() {
    const origin = window.location.origin;
    const md = `[![PQC Readiness](${origin}/api/badge/${encodeURIComponent(domain)})](${origin}/report/${reportId})`;
    await navigator.clipboard.writeText(md);
    setCopiedBadge(true);
    setTimeout(() => setCopiedBadge(false), 2000);
  }

  async function handleDeleteReport() {
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/org/scans/${encodeURIComponent(reportId)}`, {
        method: 'DELETE',
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setDeleteError(data?.error ?? 'Could not delete report.');
        setDeleting(false);
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setDeleteError('Network error deleting report.');
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void copyPermalink()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
      >
        {copiedLink ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Copied
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
            Copy link
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => void copyBadgeMarkdown()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
      >
        {copiedBadge ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Copied
          </>
        ) : (
          <>
            <Code2 className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
            SVG badge
          </>
        )}
      </button>

      <a
        href={`/api/exports/rfp-pack?scanId=${encodeURIComponent(reportId)}&format=cbom`}
        download
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-emerald-400 hover:text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300"
      >
        <Download className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        CBOM JSON
      </a>

      <a
        href={`/api/exports/rfp-pack?scanId=${encodeURIComponent(reportId)}&format=csv`}
        download
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-emerald-400 hover:text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        RFP CSV
      </a>

      <a
        href={`/api/exports/rfp-pack?scanId=${encodeURIComponent(reportId)}&format=pdf`}
        download
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-emerald-400 hover:text-emerald-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300"
      >
        <FileText className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        PDF Report
      </a>

      {canDelete ? (
        confirmDelete ? (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs">
            <span className="font-medium text-rose-700 dark:text-rose-300">Delete?</span>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDeleteReport()}
              className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {deleting ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Yes'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
              className="rounded px-1.5 py-0.5 text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 shadow-2xs transition hover:border-rose-300 hover:bg-rose-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-rose-400 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        )
      ) : null}

      {deleteError ? (
        <span className="text-xs font-medium text-rose-600 dark:text-rose-400">{deleteError}</span>
      ) : null}
    </div>
  );
}
