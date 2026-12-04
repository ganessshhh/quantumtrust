'use client';

import { useState } from 'react';
import { Check, Code2, Link2 } from 'lucide-react';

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
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950"
      >
        {copiedLink ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            Copied
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5 text-slate-400" />
            Copy link
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => void copyBadgeMarkdown()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950"
      >
        {copiedBadge ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            Copied
          </>
        ) : (
          <>
            <Code2 className="h-3.5 w-3.5 text-slate-400" />
            SVG badge
          </>
        )}
      </button>
    </div>
  );
}
