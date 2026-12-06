'use client';

import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import {
  detectPrimaryPlaybookId,
  getStackPlaybooks,
  type StackPlaybookId,
} from '@/lib/playbooks';

interface StackPlaybooksProps {
  domain: string;
  edgeProvider: string | null;
  serverHeader: string | null;
}

export function StackPlaybooks({
  domain,
  edgeProvider,
  serverHeader,
}: StackPlaybooksProps) {
  const playbooks = getStackPlaybooks(domain);
  const detectedId = detectPrimaryPlaybookId(edgeProvider, serverHeader);
  const [selectedId, setSelectedId] = useState<StackPlaybookId>(detectedId);
  const [copiedKey, setCopiedKey] = useState<'snippet' | 'verify' | null>(null);

  const active = playbooks.find((p) => p.id === selectedId) ?? playbooks[0]!;

  async function copy(text: string, key: 'snippet' | 'verify') {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#111114]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 px-6 py-4 dark:border-zinc-800">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
            <Terminal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Stack-Specific Remediation Playbooks
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
            Copy-paste hybrid <code className="font-mono">X25519MLKEM768</code> configs with safe
            classical fallback.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {playbooks.map((p) => {
            const isSelected = p.id === active.id;
            const isDetected = p.id === detectedId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                  isSelected
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <span>{p.label}</span>
                {isDetected ? (
                  <span className="rounded bg-emerald-600/15 px-1 py-0.2 font-mono text-[9px] uppercase text-emerald-700 dark:text-emerald-300">
                    detected
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              {active.filename} · Prerequisite: {active.prerequisite}
            </div>
            <p className="text-slate-600 dark:text-zinc-300">{active.summary}</p>
          </div>
          <button
            type="button"
            onClick={() => void copy(active.snippet, 'snippet')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {copiedKey === 'snippet' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy config
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200">
          {active.snippet}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="min-w-0 flex-1 overflow-x-auto font-mono text-[11px] text-slate-700 dark:text-zinc-300">
            <span className="mr-2 text-emerald-600 dark:text-emerald-400">Verify:</span>
            {active.verifyCommand}
          </div>
          <button
            type="button"
            onClick={() => void copy(active.verifyCommand, 'verify')}
            className="shrink-0 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] font-medium text-slate-600 hover:text-slate-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
          >
            {copiedKey === 'verify' ? 'Copied' : 'Copy cmd'}
          </button>
        </div>
      </div>
    </section>
  );
}
