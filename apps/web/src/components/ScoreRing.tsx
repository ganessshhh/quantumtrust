import type { PqcGrade } from '@quantumtrust/pqc-scanner';

interface ScoreRingProps {
  score: number;
  grade: PqcGrade;
}

function strokeColor(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return '#10b981';
    case 'B':
      return '#06b6d4';
    case 'C':
      return '#f59e0b';
    case 'D':
      return '#f97316';
    default:
      return '#f43f5e';
  }
}

function textColor(grade: PqcGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'text-emerald-300';
    case 'B':
      return 'text-cyan-300';
    case 'C':
      return 'text-amber-300';
    case 'D':
      return 'text-orange-300';
    default:
      return 'text-rose-300';
  }
}

export function ScoreRing({ score, grade }: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const color = strokeColor(grade);

  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth="8"
        />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-2xl font-extrabold leading-none ${textColor(grade)}`}>
          {grade}
        </span>
        <span className="mt-1 font-mono text-xs font-medium text-slate-300">
          {clamped}/100
        </span>
      </div>
    </div>
  );
}
