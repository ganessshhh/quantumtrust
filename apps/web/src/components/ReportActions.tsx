'use client';

import { useState } from 'react';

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
    <div className="flex items-center gap-4 text-xs">
      <button
        type="button"
        onClick={() => void copyPermalink()}
        className="font-medium text-zinc-600 underline-offset-4 transition hover:text-zinc-950 hover:underline"
      >
        {copiedLink ? 'Link copied' : 'Copy link'}
      </button>
      <span className="text-zinc-300">/</span>
      <button
        type="button"
        onClick={() => void copyBadgeMarkdown()}
        className="font-medium text-zinc-600 underline-offset-4 transition hover:text-zinc-950 hover:underline"
      >
        {copiedBadge ? 'Badge markdown copied' : 'Copy SVG badge'}
      </button>
    </div>
  );
}
