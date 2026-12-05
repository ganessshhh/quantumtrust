'use client';

import { useState } from 'react';
import { Check, Code2, Download, FileSpreadsheet, FileText, Link2 } from 'lucide-react';

interface ReportActionsProps {
  domain: string;
  reportId: string;
}

export function ReportActions({ domain, reportId }: ReportActionsProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState(false);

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
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
      >
        <Download className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        CBOM JSON
      </a>

      <a
        href={`/api/exports/rfp-pack?scanId=${encodeURIComponent(reportId)}&format=csv`}
        download
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        RFP CSV
      </a>

      <a
        href={`/api/exports/rfp-pack?scanId=${encodeURIComponent(reportId)}&format=pdf`}
        download
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
      >
        <FileText className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
        PDF Report
      </a>
    </div>
  );
}
