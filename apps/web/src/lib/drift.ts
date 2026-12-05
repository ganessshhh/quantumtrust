import type { PqcGrade, PqcScanReport } from '@quantumtrust/pqc-scanner';

export type DriftSeverity = 'critical' | 'warning' | 'info';

export type DriftEventType =
  | 'mlkem_lost'
  | 'grade_drop'
  | 'score_drop'
  | 'cert_bloat'
  | 'mlkem_gained'
  | 'score_improved';

export interface DetectedDrift {
  severity: DriftSeverity;
  eventType: DriftEventType;
  summary: string;
  scoreBefore: number;
  scoreAfter: number;
}

export interface DriftDetectionOptions {
  minScoreDrop?: number;
}

export interface AlertFilterConfig {
  alertOnMlKemLoss: boolean;
  alertOnScoreDrop: boolean;
}

const GRADE_RANK: Record<PqcGrade, number> = {
  'A+': 6,
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  F: 1,
};

const CERT_BLOAT_THRESHOLD_BYTES = 14_000;
const DAILY_INTERVAL_MS = 20 * 60 * 60 * 1000; // 20h buffer for daily cron jitter
const WEEKLY_INTERVAL_MS = 156 * 60 * 60 * 1000; // 6.5d buffer for weekly cadence

export function isDomainDueForMonitor(
  monitorFrequency: string,
  lastCheckedAt: string | null,
  nowMs: number = Date.now()
): boolean {
  if (monitorFrequency !== 'daily' && monitorFrequency !== 'weekly') {
    return false;
  }
  if (!lastCheckedAt) {
    return true;
  }
  const checkedMs = Date.parse(lastCheckedAt);
  if (Number.isNaN(checkedMs)) {
    return true;
  }
  const elapsed = nowMs - checkedMs;
  if (monitorFrequency === 'daily') {
    return elapsed >= DAILY_INTERVAL_MS;
  }
  return elapsed >= WEEKLY_INTERVAL_MS;
}

export function detectScanDrift(
  previous: PqcScanReport | null,
  current: PqcScanReport,
  options: DriftDetectionOptions = {}
): DetectedDrift[] {
  if (!previous) {
    return [];
  }

  const minScoreDrop = Math.max(1, Math.min(50, Math.round(options.minScoreDrop ?? 5)));
  const drifts: DetectedDrift[] = [];
  const scoreBefore = previous.score;
  const scoreAfter = current.score;
  const scoreDelta = scoreAfter - scoreBefore;

  // 1. Critical: Hybrid ML-KEM support disappeared
  if (previous.tls.supportsHybridMlKem && !current.tls.supportsHybridMlKem) {
    drifts.push({
      severity: 'critical',
      eventType: 'mlkem_lost',
      summary: `Hybrid ML-KEM (X25519MLKEM768) support dropped on ${current.domain} (now ${
        current.tls.negotiatedGroup ?? 'classical-only'
      }).`,
      scoreBefore,
      scoreAfter,
    });
  }

  // 2. Critical: Overall PQC grade degraded
  const prevRank = GRADE_RANK[previous.grade] ?? 0;
  const currRank = GRADE_RANK[current.grade] ?? 0;
  if (currRank < prevRank) {
    drifts.push({
      severity: 'critical',
      eventType: 'grade_drop',
      summary: `PQC grade degraded from ${previous.grade} (${scoreBefore}) to ${current.grade} (${scoreAfter}).`,
      scoreBefore,
      scoreAfter,
    });
  } else if (scoreDelta <= -minScoreDrop) {
    // 3. Warning: Score dropped beyond threshold without crossing a grade boundary
    drifts.push({
      severity: 'warning',
      eventType: 'score_drop',
      summary: `PQC score dropped by ${Math.abs(scoreDelta)} points (${scoreBefore} -> ${scoreAfter}).`,
      scoreBefore,
      scoreAfter,
    });
  }

  // 4. Warning: Certificate chain crossed 14 KB fragmentation risk threshold
  const prevCertBytes = previous.tls.totalCertChainBytes ?? 0;
  const currCertBytes = current.tls.totalCertChainBytes ?? 0;
  if (prevCertBytes <= CERT_BLOAT_THRESHOLD_BYTES && currCertBytes > CERT_BLOAT_THRESHOLD_BYTES) {
    drifts.push({
      severity: 'warning',
      eventType: 'cert_bloat',
      summary: `Certificate chain bloated to ${(currCertBytes / 1024).toFixed(1)} KB (exceeds 14 KB MTU threshold).`,
      scoreBefore,
      scoreAfter,
    });
  }

  // 5. Info: Positive remediation milestones (recorded in timeline, non-paging)
  if (!previous.tls.supportsHybridMlKem && current.tls.supportsHybridMlKem) {
    drifts.push({
      severity: 'info',
      eventType: 'mlkem_gained',
      summary: `Hybrid ML-KEM (${current.tls.negotiatedGroup ?? 'X25519MLKEM768'}) is now active on ${current.domain} (${scoreBefore} -> ${scoreAfter}).`,
      scoreBefore,
      scoreAfter,
    });
  } else if (scoreDelta >= minScoreDrop) {
    drifts.push({
      severity: 'info',
      eventType: 'score_improved',
      summary: `PQC score improved by +${scoreDelta} points (${previous.grade} ${scoreBefore} -> ${current.grade} ${scoreAfter}).`,
      scoreBefore,
      scoreAfter,
    });
  }

  return drifts;
}

export function filterAlertableDrifts(
  drifts: DetectedDrift[],
  config: AlertFilterConfig
): DetectedDrift[] {
  return drifts.filter((drift) => {
    if (drift.severity === 'info') {
      return false;
    }
    if (drift.eventType === 'mlkem_lost') {
      return config.alertOnMlKemLoss;
    }
    if (drift.eventType === 'grade_drop' || drift.eventType === 'score_drop') {
      return config.alertOnScoreDrop;
    }
    // Always alert on certificate bloat warnings
    return true;
  });
}
