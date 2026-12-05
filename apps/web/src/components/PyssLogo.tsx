export function PyssMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg bg-slate-950 text-white shadow-xs ring-1 ring-slate-900/10 dark:bg-white dark:text-slate-950 dark:ring-white/15 ${className}`}
      aria-hidden="true"
    >
      <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none">
        {/* Precision yardstick calibration bars + quantum shield frame */}
        <path
          d="M12 2.75L4.5 6v5.5c0 4.85 3.2 9.15 7.5 10.75 4.3-1.6 7.5-5.9 7.5-10.75V6L12 2.75Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M8.75 11.75h6.5M8.75 8.75h3.5M8.75 14.75h4.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="15.25" cy="8.75" r="1.25" fill="#6366f1" />
      </svg>
    </span>
  );
}

export function PyssWordmark({ showTagline = false }: { showTagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <PyssMark />
      <span className="flex flex-col leading-none">
        <span className="text-[16px] font-bold tracking-tight text-slate-950 dark:text-white">
          Pyss
        </span>
        {showTagline ? (
          <span className="mt-0.5 text-[10px] font-medium tracking-wide text-slate-500 dark:text-zinc-400">
            Post-quantum Yardstick for Security Status
          </span>
        ) : null}
      </span>
    </span>
  );
}
