import type { PqcGrade, RiskLevel } from '@quantumtrust/pqc-scanner';

export interface BenchmarkEntry {
  domain: string;
  name: string;
  sector: string;
  reachable: boolean;
  score: number;
  grade: PqcGrade;
  protocol: string | null;
  supportsHybridMlKem: boolean;
  negotiatedGroup: string | null;
  hybridHandshakeMs: number | null;
  classicalHandshakeMs: number | null;
  fragmentationRisk: RiskLevel;
  leafAlgorithm: string | null;
  totalCertChainBytes: number;
  edgeProvider: string | null;
  hstsEnabled: boolean;
  httpStatus: number | null;
  oidcDiscovered: boolean;
  jwksAlgorithms: string[];
  cookie4KbRisk: RiskLevel;
  error: string | null;
}

export interface SectorStat {
  sector: string;
  total: number;
  reachable: number;
  mlkemCount: number;
  mlkemPct: number;
  avgScore: number;
  hstsPct: number;
  fragmentationHighCount: number;
}

export interface EdgeStat {
  provider: string;
  total: number;
  mlkemCount: number;
  mlkemPct: number;
  shareOfAllMlkemPct: number;
}

export interface GradeStat {
  grade: PqcGrade;
  count: number;
  pct: number;
}

export interface BenchmarkDataset {
  meta: {
    title: string;
    generatedAt: string;
    nodeVersion: string;
    opensslVersion: string;
    totalDomains: number;
    durationSeconds: number;
  };
  summary: {
    totalDomains: number;
    reachableCount: number;
    unreachableCount: number;
    mlkemCount: number;
    mlkemAdoptionPct: number;
    classicalOnlyCount: number;
    classicalOnlyPct: number;
    edgeDependentMlkemCount: number;
    edgeDependentMlkemPct: number;
    directOriginMlkemCount: number;
    tls13Count: number;
    tls13Pct: number;
    hstsCount: number;
    hstsPct: number;
    fragmentationHighCount: number;
    oidcExposedCount: number;
    avgScore: number;
  };
  sectors: SectorStat[];
  edgeBreakdown: EdgeStat[];
  gradeDistribution: GradeStat[];
  results: BenchmarkEntry[];
}
