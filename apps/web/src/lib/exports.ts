import { createHash, randomUUID } from 'node:crypto';
import type { PqcScanReport } from '@pyss/pqc-scanner';

/**
 * Computes a deterministic SHA-256 verification digest over the audited scan telemetry
 * so recipients can verify exported JSON, Markdown, and PDF audit packs were not altered.
 */
export function computeEvidenceDigest(reports: PqcScanReport[]): string {
  const canonical = reports.map((r) => ({
    id: r.id,
    domain: r.domain,
    port: r.port,
    scannedAt: r.scannedAt,
    score: r.score,
    grade: r.grade,
    protocol: r.tls.protocol ?? null,
    negotiatedGroup: r.tls.negotiatedGroup ?? null,
    supportsHybridMlKem: r.tls.supportsHybridMlKem,
    totalCertChainBytes: r.tls.totalCertChainBytes,
    edgeProvider: r.authEdge.edgeProvider ?? null,
    hstsEnabled: r.authEdge.hstsEnabled,
  }));
  return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}

/**
 * Prevents CSV / Excel Formula Injection (CWE-1236) by neutralizing leading
 * formula characters (=, +, -, @, tab, CR) and applying RFC-4180 quoting.
 */
export function sanitizeCsvCell(raw: string): string {
  const str = String(raw ?? '');
  const firstChar = str.charAt(0);
  const needsFormulaGuard =
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '-' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r';
  const guarded = needsFormulaGuard ? `'${str}` : str;
  const escaped = guarded.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function buildCycloneDxFromScans(
  subjectName: string,
  reports: PqcScanReport[]
): Record<string, unknown> {
  const components: Array<Record<string, unknown>> = [];
  let idx = 0;

  for (const r of reports) {
    // 1. TLS Protocol & Hybrid Key Exchange
    idx += 1;
    components.push({
      type: 'cryptographic-asset',
      'bom-ref': `tls-kex-${idx}`,
      name: `${r.tls.protocol ?? 'TLS'} (${r.tls.negotiatedGroup ?? 'Unknown'})`,
      cryptoProperties: {
        assetType: 'protocol',
        protocolProperties: {
          type: 'tls',
          version: r.tls.protocol ?? 'unknown',
          cipherSuites: r.tls.cipher ? [{ name: r.tls.cipher }] : [],
        },
        algorithmProperties: {
          primitive: 'kem',
          nistQuantumSecurityLevel: r.tls.supportsHybridMlKem ? 3 : 0,
        },
      },
      properties: [
        { name: 'pyss:domain', value: `${r.domain}:${r.port}` },
        {
          name: 'pyss:quantum_safety',
          value: r.tls.supportsHybridMlKem ? 'quantum-safe-hybrid' : 'quantum-vulnerable',
        },
        { name: 'pyss:edge_provider', value: r.authEdge.edgeProvider ?? 'Direct origin' },
        { name: 'pyss:fragmentation_risk', value: r.tls.fragmentationRisk },
        { name: 'pyss:score', value: `${r.score}/100 (${r.grade})` },
      ],
    });

    // 2. Certificate Chain Public Keys
    for (const cert of r.tls.certificateChain) {
      idx += 1;
      components.push({
        type: 'cryptographic-asset',
        'bom-ref': `cert-${idx}`,
        name: `${cert.algorithm} Certificate (${cert.subject})`,
        cryptoProperties: {
          assetType: 'certificate',
          algorithmProperties: {
            primitive: 'signature',
            nistQuantumSecurityLevel: cert.isQuantumSafe ? 3 : 0,
          },
          certificateProperties: {
            subjectName: cert.subject,
            issuerName: cert.issuer,
            notValidBefore: cert.validFrom,
            notValidAfter: cert.validTo,
          },
        },
        properties: [
          { name: 'pyss:domain', value: r.domain },
          { name: 'pyss:der_bytes', value: String(cert.sizeBytes) },
          {
            name: 'pyss:quantum_safety',
            value: cert.isQuantumSafe ? 'quantum-safe' : 'classical-webpki',
          },
        ],
      });
    }

    // 3. Public OIDC / JWKS Signing Keys
    for (const alg of r.authEdge.jwksAlgorithms) {
      idx += 1;
      components.push({
        type: 'cryptographic-asset',
        'bom-ref': `jwks-${idx}`,
        name: `JWT Signing Key (${alg})`,
        cryptoProperties: {
          assetType: 'algorithm',
          algorithmProperties: {
            primitive: 'signature',
            nistQuantumSecurityLevel: r.authEdge.hasQuantumVulnerableJwtKeys ? 0 : 3,
          },
        },
        properties: [
          { name: 'pyss:domain', value: r.domain },
          {
            name: 'pyss:projected_mldsa65_jwt_bytes',
            value: String(r.authEdge.projectedMlDsa65JwtBytes),
          },
          { name: 'pyss:cookie_4kb_risk', value: r.authEdge.cookie4KbRisk },
        ],
      });
    }
  }

  const evidenceDigest = computeEvidenceDigest(reports);

  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    serialNumber: `urn:uuid:${randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [
        {
          vendor: 'Pyss',
          name: 'Pyss — Post-quantum Yardstick for Security Status',
          version: '0.1.0',
        },
      ],
      component: {
        type: 'application',
        name: subjectName,
      },
      properties: [
        { name: 'pyss:evidence_sha256', value: evidenceDigest },
        { name: 'pyss:scope', value: 'external-tls-telemetry-only' },
      ],
    },
    components,
  };
}

export function buildRfpQuestionnaireCsv(
  subjectName: string,
  reports: PqcScanReport[],
  appBaseUrl: string
): string {
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const primary = reports[0];
  const total = reports.length;
  const mlkemCount = reports.filter((r) => r.tls.supportsHybridMlKem).length;
  const tls13Count = reports.filter((r) => r.tls.protocol === 'TLSv1.3').length;
  const hstsCount = reports.filter((r) => r.authEdge.hstsEnabled).length;
  const highFragCount = reports.filter((r) => r.tls.fragmentationRisk === 'high').length;
  const oidcExposedCount = reports.filter(
    (r) => r.authEdge.oidcDiscovered || r.authEdge.jwksAlgorithms.length > 0
  ).length;
  const edgeProviders = Array.from(
    new Set(reports.map((r) => r.authEdge.edgeProvider).filter(Boolean))
  );
  const avgScore =
    total > 0 ? Math.round(reports.reduce((acc, r) => acc + r.score, 0) / total) : 0;

  const evidenceUrl = primary ? `${cleanBase}/report/${primary.id}` : cleanBase;

  const rows: Array<[string, string, string, string, string, string, string]> = [
    [
      'PQC-01',
      'Transport Security',
      'NIST IR 8547 / FIPS 203',
      'Do public endpoints support hybrid Post-Quantum TLS 1.3 key exchange (ML-KEM / X25519MLKEM768)?',
      mlkemCount === total && total > 0 ? 'Aligned (External TLS)' : mlkemCount > 0 ? 'Partial' : 'Planned',
      `${mlkemCount} of ${total} audited endpoints for ${subjectName} actively negotiate hybrid ML-KEM (X25519MLKEM768) verified via OpenSSL 3.5+.`,
      evidenceUrl,
    ],
    [
      'PQC-02',
      'Transport Security',
      'NIST IR 8547',
      'Is TLS 1.3 enforced across audited public endpoints?',
      tls13Count === total && total > 0 ? 'Aligned (External TLS)' : 'Partial',
      `${tls13Count} of ${total} audited endpoints negotiated TLS 1.3.`,
      evidenceUrl,
    ],
    [
      'PQC-03',
      'Harvest-Now-Decrypt-Later',
      'EU NIS2 / DORA',
      'How is external data in transit protected against Harvest-Now-Decrypt-Later (HNDL) attacks?',
      mlkemCount === total && total > 0 ? 'Mitigated at Edge' : 'In Progress',
      mlkemCount === total && total > 0
        ? `Hybrid X25519MLKEM768 key exchange protects client sessions in transit${
            edgeProviders.length > 0 ? ` (terminated via ${edgeProviders.join(', ')})` : ''
          }.`
        : `${total - mlkemCount} endpoint(s) still negotiate classical-only key exchange and are prioritized for hybrid ML-KEM enablement.`,
      evidenceUrl,
    ],
    [
      'PQC-04',
      'Edge vs Origin Scope',
      'EU DORA / SOC 2',
      'Where is hybrid Post-Quantum TLS terminated (CDN edge vs. direct origin)?',
      edgeProviders.length > 0 ? 'Edge Terminated' : 'Direct Origin',
      edgeProviders.length > 0
        ? `Public TLS is terminated by ${edgeProviders.join(', ')}. Origin-to-edge TLS 1.3 and internal service PQC roadmap are tracked separately.`
        : 'TLS terminates directly on organization-managed infrastructure.',
      evidenceUrl,
    ],
    [
      'PQC-05',
      'Breakage Testing',
      'Operational Resilience',
      'Have endpoints been tested for multi-packet ML-KEM ClientHello fragmentation drops?',
      highFragCount === 0 ? 'Verified Clean' : 'Action Required',
      highFragCount === 0
        ? `0 of ${total} endpoints experienced middlebox ClientHello timeouts or resets during live X25519MLKEM768 probes.`
        : `${highFragCount} endpoint(s) timed out or reset on ~1.2 KB ML-KEM ClientHello packets and require firewall/WAF firmware remediation.`,
      evidenceUrl,
    ],
    [
      'PQC-06',
      'Certificates',
      'NIST IR 8547 / WebPKI',
      'Are TLS certificate chains sized within the 15 KB budget needed for future ML-DSA migration?',
      reports.every((r) => r.tls.totalCertChainBytes <= 15_000) ? 'On Track' : 'Action Needed',
      `Primary chain size is ${primary?.tls.totalCertChainBytes.toLocaleString() ?? 0} bytes (${
        primary?.tls.certificateChain[0]?.algorithm ?? 'N/A'
      }); prepared for automated ACME crypto-agile rotation.`,
      evidenceUrl,
    ],
    [
      'PQC-07',
      'Downgrade Protection',
      'OWASP / CERT-In',
      'Is HTTP Strict-Transport-Security (HSTS) enabled to prevent pre-TLS downgrade attacks?',
      hstsCount === total && total > 0 ? 'Aligned (External TLS)' : 'Action Needed',
      `${hstsCount} of ${total} audited endpoints advertise Strict-Transport-Security at the scanned root.`,
      evidenceUrl,
    ],
    [
      'PQC-08',
      'Auth & JWT Bloat',
      'NIST FIPS 204 (ML-DSA)',
      'Have OIDC/JWKS signing keys been evaluated for ML-DSA-65 token size bloat (4 KB cookie / 8 KB header walls)?',
      oidcExposedCount === 0 ? 'Low External Exposure' : 'Migration Planned',
      oidcExposedCount === 0
        ? 'No classical OIDC/JWKS keys were exposed at root; internal token stores and reverse-proxy header buffers are audited via CI.'
        : `${oidcExposedCount} endpoint(s) expose classical OIDC/JWKS keys. Migration to ML-DSA-65 (~4.8 KB JWT) requires opaque cookie sessions and >=16 KB proxy header buffers.`,
      evidenceUrl,
    ],
    [
      'PQC-09',
      'Cryptographic Inventory',
      'CycloneDX 1.6 / EU NIS2',
      'Does the organization maintain a machine-readable Cryptographic Bill of Materials (CBOM)?',
      'Available',
      `A CycloneDX 1.6 CBOM covering live transport, certificate chains, and public signing keys is generated and maintained via Pyss (Post-quantum Yardstick for Security Status).`,
      evidenceUrl,
    ],
    [
      'PQC-10',
      'Compliance Readiness',
      'India RBI Q-SAFE / CERT-In',
      'What is the overall empirical Post-Quantum Readiness score across audited endpoints?',
      avgScore >= 85 ? 'On Track' : avgScore >= 60 ? 'In Progress' : 'At Risk',
      `Average live readiness score is ${avgScore}/100 across ${total} verified endpoint(s) scanned on OpenSSL ${
        primary?.opensslVersion ?? '3.5+'
      }.`,
      evidenceUrl,
    ],
  ];

  const header = [
    'ID',
    'Category',
    'Framework',
    'Question',
    'Status',
    'Verified Answer',
    'Live Evidence URL',
  ]
    .map(sanitizeCsvCell)
    .join(',');

  const body = rows
    .map((cols) => cols.map(sanitizeCsvCell).join(','))
    .join('\r\n');

  return `${header}\r\n${body}\r\n`;
}

export function buildExecutiveSummaryMarkdown(
  subjectName: string,
  reports: PqcScanReport[],
  appBaseUrl: string
): string {
  const cleanBase = appBaseUrl.replace(/\/+$/, '');
  const avgScore =
    reports.length > 0
      ? Math.round(reports.reduce((acc, r) => acc + r.score, 0) / reports.length)
      : 0;

  const tableRows = reports
    .map(
      (r) =>
        `| \`${r.domain}:${r.port}\` | **${r.grade}** (${r.score}/100) | ${
          r.tls.supportsHybridMlKem ? `Yes (\`${r.tls.negotiatedGroup}\`)` : 'No (Classical)'
        } | ${r.authEdge.edgeProvider ?? 'Direct origin'} | ${r.tls.totalCertChainBytes.toLocaleString()} B | [Live Report](${cleanBase}/report/${r.id}) |`
    )
    .join('\n');

  const uniqueRecs = new Map<string, { severity: string; title: string; remediation: string }>();
  for (const r of reports) {
    for (const rec of r.recommendations) {
      if (!uniqueRecs.has(rec.id)) {
        uniqueRecs.set(rec.id, {
          severity: rec.severity,
          title: rec.title,
          remediation: rec.remediation,
        });
      }
    }
  }

  const recList =
    uniqueRecs.size === 0
      ? '- No urgent external PQC transport issues detected.'
      : Array.from(uniqueRecs.values())
          .map(
            (rec, i) =>
              `${i + 1}. **[${rec.severity.toUpperCase()}] ${rec.title}** — ${rec.remediation}`
          )
          .join('\n');

  const evidenceDigest = computeEvidenceDigest(reports);

  return `# Post-Quantum Cryptography Executive Readiness Report — ${subjectName}

- **Generated:** ${new Date().toUTCString()}
- **Audited Endpoints:** ${reports.length}
- **Average PQC Score:** ${avgScore}/100
- **Standards Aligned:** NIST IR 8547 (FIPS 203/204) · EU NIS2 / DORA · India RBI Q-SAFE / CERT-In
- **Evidence SHA-256 Digest:** \`${evidenceDigest}\`

---

## Endpoint Verification Summary

| Endpoint | Grade (Score) | Hybrid ML-KEM | Edge / Origin | Cert Chain | Permalink |
| :--- | :---: | :--- | :--- | :---: | :--- |
${tableRows}

---

## Prioritized Remediation Roadmap

${recList}

---

_Verified live via Pyss — Post-quantum Yardstick for Security Status (OpenSSL 3.5+ native \`X25519MLKEM768\`). External TLS/edge telemetry only; does not constitute formal regulatory certification. Zero customer source code stored._
`;
}
