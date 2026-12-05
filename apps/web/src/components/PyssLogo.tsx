export function PyssMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-950 text-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
      aria-hidden="true"
    >
      <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none">
        {/* Stylized geometric P stem + precision yardstick gauge bars */}
        <path
          d="M6.5 4.5v15"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M6.5 5.5h5.5a4 4 0 0 1 0 8H6.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 17.5h5.5"
          stroke="#10b981"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="17.5" cy="9.5" r="1.5" fill="#10b981" />
      </svg>
    </span>
  );
}

export function PyssWordmark({ showTagline = false }: { showTagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-zinc-950 dark:text-white">
      <PyssMark />
      <span className="flex flex-col leading-none">
        <span className="text-[16px] font-bold tracking-tight">Pyss</span>
        {showTagline ? (
          <span className="mt-1 font-mono text-[10px] tracking-wide text-zinc-500 dark:text-zinc-400">
            Post-quantum Yardstick for Security Status
          </span>
        ) : null}
      </span>
    </span>
  );
}
