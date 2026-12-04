export type PqcGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
export type RiskLevel = 'low' | 'medium' | 'high' | 'unknown';

export interface ValidatedTarget {
  domain: string;
  port: number;
  resolvedIp: string;
  ipFamily: 4 | 6;
  allResolvedIps: string[];
}

export interface ScanOptions {
  port?: number;
  timeoutMs?: number;
}

export interface CertSummary {
  subject: string;
  issuer: string;
  algorithm: string;
  keyBits?: number;
  validFrom: string;
  validTo: string;
  daysRemaining?: number;
  isQuantumSafe: boolean;
  sizeBytes: number;
}

export interface TlsProbeResult {
  reachable: boolean;
  resolvedIp?: string;
  protocol?: string;
  cipher?: string;
  supportsHybridMlKem: boolean;
  negotiatedGroup?: string;
  hybridHandshakeMs?: number;
  classicalHandshakeMs?: number;
  fragmentationRisk: RiskLevel;
  fragmentationNote: string;
  certificateChain: CertSummary[];
  totalCertChainBytes: number;
  error?: string;
}

export interface AuthEdgeProbeResult {
  httpStatus?: number;
  redirectLocation?: string | null;
  edgeProvider: string | null;
  serverHeader: string | null;
  hstsEnabled: boolean;
  oidcDiscovered: boolean;
  oidcIssuer?: string;
  jwksAlgorithms: string[];
  hasQuantumVulnerableJwtKeys: boolean;
  projectedMlDsa65JwtBytes: number;
  cookie4KbRisk: RiskLevel;
  header8KbRisk: RiskLevel;
}

export interface PillarScore {
  score: number;
  max: number;
  note: string;
}

export interface ScorePillars {
  transport: PillarScore;
  certificates: PillarScore;
  authEdge: PillarScore;
  breakage: PillarScore;
}

export interface FrameworkAssessment {
  framework: 'NIST IR 8547' | 'EU NIS2 / DORA' | 'India RBI Q-SAFE / CERT-In';
  status: 'on_track' | 'action_needed' | 'at_risk';
  nextMilestone: string;
  summary: string;
}

export interface ScanRecommendation {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  layer: 'transport' | 'certificates' | 'auth_tokens' | 'compliance';
  title: string;
  detail: string;
  remediation: string;
}

export interface PqcScanReport {
  id: string;
  domain: string;
  port: number;
  scannedAt: string;
  opensslVersion: string;
  score: number;
  grade: PqcGrade;
  pillars?: ScorePillars;
  tls: TlsProbeResult;
  authEdge: AuthEdgeProbeResult;
  frameworks: FrameworkAssessment[];
  recommendations: ScanRecommendation[];
}
