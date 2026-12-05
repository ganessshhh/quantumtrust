export function PyssMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${className}`} aria-hidden="true">
      <svg className="h-full w-full" viewBox="0 0 28 28" fill="none">
        {/* Precision reticle corners */}
        <path
          d="M3 8.5V4.5A1.5 1.5 0 0 1 4.5 3h4M25 8.5V4.5A1.5 1.5 0 0 0 23.5 3h-4M3 19.5v4A1.5 1.5 0 0 0 4.5 25h4M25 19.5v4a1.5 1.5 0 0 1-1.5 1.5h-4"
          stroke="#6b82f2"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        {/* Vertical yardstick stem & calibrated ticks */}
        <path
          d="M11 7.5v13M11 9.5h6M11 14h4.25M11 18.5h6"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
        {/* Quantum calibration dot */}
        <circle cx="18.25" cy="14" r="1.6" fill="#6b82f2" />
      </svg>
    </span>
  );
}

export function PyssWordmark({ showTagline = false }: { showTagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-slate-950 dark:text-white">
      <PyssMark className="h-7 w-7" />
      <span className="flex flex-col leading-none">
        <span className="text-[16px] font-bold tracking-tight">Pyss</span>
        {showTagline ? (
          <span className="mt-1 font-mono text-[10px] tracking-wide text-slate-500 dark:text-slate-400">
            Post-quantum Yardstick for Security Status
          </span>
        ) : null}
      </span>
    </span>
  );
}
