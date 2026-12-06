export type QuantumSafety = 'quantum-safe' | 'quantum-vulnerable';

export interface CryptoFinding {
  algorithm: string;
  primitive: 'pke' | 'signature' | 'key-agree' | 'ae' | 'hash' | 'kdf' | 'kem' | 'protocol';
  quantumSafety: QuantumSafety;
  file: string;
  line: number;
  note: string;
}

export interface SchemaLintFinding {
  id: string;
  severity: 'critical' | 'warning';
  category:
    | 'sql_truncation'
    | 'prisma_truncation'
    | 'nginx_header_bloat'
    | 'nginx_tls_legacy'
    | 'dockerfile_openssl_legacy';
  file: string;
  line: number;
  title: string;
  detail: string;
  remediation: string;
}

export interface CycloneDxComponent {
  type: 'cryptographic-asset';
  'bom-ref': string;
  name: string;
  cryptoProperties: {
    assetType: 'algorithm' | 'protocol';
    algorithmProperties?: {
      primitive: string;
      nistQuantumSecurityLevel: number;
    };
  };
  properties: Array<{ name: string; value: string }>;
}

export interface CycloneDxCbom {
  bomFormat: 'CycloneDX';
  specVersion: '1.6';
  serialNumber: string;
  version: number;
  metadata: {
    timestamp: string;
    tools: Array<{ vendor: string; name: string; version: string }>;
    component: {
      type: 'application';
      name: string;
    };
  };
  components: CycloneDxComponent[];
}

export interface CliScanSummary {
  repoName: string;
  commitSha?: string;
  scannedFiles: number;
  quantumVulnerableCount: number;
  quantumSafeCount: number;
  schemaLintCount: number;
  cyclonedxCbom: CycloneDxCbom;
  schemaLintFindings: SchemaLintFinding[];
}
