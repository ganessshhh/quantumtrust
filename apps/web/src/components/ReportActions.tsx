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
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        onClick={() => void copyPermalink()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white"
      >
        {copiedLink ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            Copied Link
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5" />
            Copy Report Link
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => void copyBadgeMarkdown()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-white"
      >
        {copiedBadge ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            Copied Badge Markdown
          </>
        ) : (
          <>
            <Code2 className="h-3.5 w-3.5" />
            Copy SVG Badge
          </>
        )}
      </button>
    </div>
  );
}
