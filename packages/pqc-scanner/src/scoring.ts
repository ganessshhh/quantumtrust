import type {
  AuthEdgeProbeResult,
  FrameworkAssessment,
  PqcGrade,
  ScanRecommendation,
  ScorePillars,
  TlsProbeResult,
} from './types.js';

export interface ScoringOutput {
  score: number;
  grade: PqcGrade;
  pillars: ScorePillars;
  frameworks: FrameworkAssessment[];
  recommendations: ScanRecommendation[];
}

export function scoreToGrade(score: number): PqcGrade {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export function evaluateScan(
  tls: TlsProbeResult,
  authEdge: AuthEdgeProbeResult
): ScoringOutput {
  const recommendations: ScanRecommendation[] = [];

  if (!tls.reachable) {
    return {
      score: 0,
      grade: 'F',
      pillars: {
        transport: { score: 0, max: 45, note: 'TLS handshake failed' },
        certificates: { score: 0, max: 20, note: 'Certificate chain unverified' },
        authEdge: { score: 0, max: 20, note: 'HTTP/edge inspection unavailable' },
        breakage: { score: 0, max: 15, note: 'Endpoint unreachable' },
      },
      frameworks: [
        {
          framework: 'NIST IR 8547',
          status: 'at_risk',
          nextMilestone: '2030 deprecation / 2035 disallowance',
          summary:
            'External TLS handshake failed; public transport alignment with NIST IR 8547 cannot be observed.',
        },
        {
          framework: 'EU NIS2 / DORA',
          status: 'at_risk',
          nextMilestone: '2026–2027 PQC transition roadmaps',
          summary:
            'Endpoint TLS verification failed, blocking external cryptographic inventory and resilience signals.',
        },
        {
          framework: 'India RBI Q-SAFE / CERT-In',
          status: 'at_risk',
          nextMilestone: 'RBI expert-committee roadmap & 2027 NQM readiness',
          summary:
            'Unable to verify public TLS posture or certificate validity for RBI Q-SAFE roadmap alignment signals.',
        },
      ],
      recommendations: [
        {
          id: 'tls-unreachable',
          severity: 'critical',
          layer: 'transport',
          title: 'Fix TLS connectivity and certificate verification',
          detail: tls.error ?? 'Could not complete a verified TLS handshake.',
          remediation:
            'Ensure port 443 serves a valid, publicly trusted TLS 1.3 certificate chain matching this hostname.',
        },
      ],
    };
  }

  let transportScore = 0;
  let certScore = 0;
  let authEdgeScore = 0;
  let breakageScore = 0;

  // -------------------------------------------------------------------------
  // Pillar 1: Transport & Hybrid PQC Key Exchange (45 points)
  // -------------------------------------------------------------------------
  const isTls13 = tls.protocol === 'TLSv1.3';
  if (isTls13) {
    transportScore += 15;
  } else {
    recommendations.push({
      id: 'upgrade-tls-13',
      severity: 'critical',
      layer: 'transport',
      title: 'Upgrade endpoint to TLS 1.3',
      detail: `Endpoint negotiated ${tls.protocol ?? 'an older TLS version'}. Hybrid post-quantum key exchange (X25519MLKEM768) requires TLS 1.3.`,
      remediation:
        'Enable TLS 1.3 on your load balancer, CDN, or reverse proxy (Nginx 1.25+/OpenSSL 3.5+, Envoy, Cloudflare, or AWS ALB).',
    });
  }

  if (tls.supportsHybridMlKem) {
    transportScore += 30;
  } else {
    recommendations.push({
      id: 'enable-mlkem',
      severity: 'critical',
      layer: 'transport',
      title: 'Enable hybrid ML-KEM (X25519MLKEM768) key exchange',
      detail:
        'Traffic is currently vulnerable to Harvest-Now-Decrypt-Later (HNDL) quantum interception because only classical key exchange was negotiated.',
      remediation: authEdge.edgeProvider
        ? `Enable Post-Quantum TLS (X25519MLKEM768) on ${authEdge.edgeProvider} and verify origin-to-edge TLS also upgrades to OpenSSL 3.5+ / BoringSSL.`
        : 'Upgrade TLS termination to OpenSSL 3.5+ / BoringSSL and advertise X25519MLKEM768 in your TLS 1.3 supported groups.',
    });
  }

  // -------------------------------------------------------------------------
  // Pillar 2: Certificate Chain Hygiene & PQC Size Budget (20 points)
  // -------------------------------------------------------------------------
  const leafCert = tls.certificateChain[0];
  const hasPqcCert = tls.certificateChain.some((c) => c.isQuantumSafe);
  const isWeakRsa =
    leafCert !== undefined &&
    leafCert.algorithm.startsWith('RSA') &&
    (leafCert.keyBits ?? 2048) < 2048;

  if (hasPqcCert) {
    certScore += 20;
  } else if (leafCert && !isWeakRsa) {
    // Classical leaf certs are currently expected globally while public WebPKI PQC roots mature
    certScore += 14;
    if (leafCert.algorithm.startsWith('ECDSA')) {
      certScore += 2; // Cleaner size baseline before migrating to ML-DSA
    }
    if (tls.totalCertChainBytes <= 10_000) {
      certScore += 4;
    } else if (tls.totalCertChainBytes <= 15_000) {
      certScore += 2;
      recommendations.push({
        id: 'cert-chain-size-warning',
        severity: 'warning',
        layer: 'certificates',
        title: 'Trim certificate chain size before PQC migration',
        detail: `Current certificate chain is ${tls.totalCertChainBytes.toLocaleString()} bytes. Migrating to ML-DSA certificates will significantly increase chain size.`,
        remediation:
          'Remove unnecessary root certificates from the server bundle and prepare for short-lived ACME / crypto-agile certificate rotation.',
      });
    } else {
      recommendations.push({
        id: 'cert-chain-size-high',
        severity: 'warning',
        layer: 'certificates',
        title: 'Certificate chain exceeds 15 KB budget',
        detail: `Current chain is ${tls.totalCertChainBytes.toLocaleString()} bytes, which risks TLS handshake fragmentation once PQC signatures are introduced.`,
        remediation:
          'Minimize intermediate chains and ensure your TLS stack supports RFC 8879 certificate compression.',
      });
    }
  } else if (isWeakRsa) {
    certScore += 4;
    recommendations.push({
      id: 'weak-rsa-cert',
      severity: 'critical',
      layer: 'certificates',
      title: 'Replace weak RSA leaf certificate',
      detail: `Leaf certificate uses ${leafCert?.algorithm ?? 'weak RSA'}, below modern classical minimums.`,
      remediation:
        'Rotate immediately to ECDSA P-256 (short-term) with automated ACME rotation ready for ML-DSA.',
    });
  }

  // -------------------------------------------------------------------------
  // Pillar 3: Auth Tokens, Edge Visibility & HSTS (20 points)
  // -------------------------------------------------------------------------
  if (authEdge.hstsEnabled) {
    authEdgeScore += 8;
  } else {
    const redirectHint = authEdge.redirectLocation
      ? ` Note: root returned HTTP ${authEdge.httpStatus ?? 301} redirecting to ${authEdge.redirectLocation} — verify HSTS is also set on the apex domain before redirect.`
      : '';
    recommendations.push({
      id: 'enable-hsts',
      severity: 'warning',
      layer: 'transport',
      title: 'Enable Strict-Transport-Security (HSTS)',
      detail: `No HSTS header was detected on the scanned root response, leaving clients exposed to downgrade attacks prior to TLS 1.3 / PQC negotiation.${redirectHint}`,
      remediation:
        'Add header `Strict-Transport-Security: max-age=31536000; includeSubDomains` at your edge or reverse proxy (including on apex redirect responses).',
    });
  }

  if (authEdge.oidcDiscovered || authEdge.jwksAlgorithms.length > 0) {
    if (authEdge.hasQuantumVulnerableJwtKeys) {
      authEdgeScore += 6;
      recommendations.push({
        id: 'mldsa-jwt-bloat-risk',
        severity: 'warning',
        layer: 'auth_tokens',
        title: 'Plan for ML-DSA JWT token bloat (4 KB cookie & 8 KB header walls)',
        detail: `Public OIDC/JWKS advertises classical signing keys (${authEdge.jwksAlgorithms.join(', ')}). Migrating these tokens to ML-DSA-65 grows each JWT to ~${authEdge.projectedMlDsa65JwtBytes.toLocaleString()} bytes, exceeding RFC 6265's 4 KB browser cookie limit and risking HTTP 431 errors on default 8 KB Nginx/ALB buffers.`,
        remediation:
          'Avoid storing raw JWTs in browser cookies (use opaque session IDs backed by server-side stores), raise proxy `large_client_header_buffers` to 16–32 KB, and audit DB `VARCHAR` columns storing tokens or public keys.',
      });
    } else {
      authEdgeScore += 12;
    }
  } else {
    // No public OIDC/JWKS exposed at root — give neutral-positive baseline
    authEdgeScore += 10;
  }

  if (authEdge.edgeProvider && tls.supportsHybridMlKem) {
    authEdgeScore += 2;
    recommendations.push({
      id: 'verify-origin-pqc',
      severity: 'info',
      layer: 'compliance',
      title: `Verify origin-to-${authEdge.edgeProvider} encryption`,
      detail: `${authEdge.edgeProvider} terminates hybrid ML-KEM at the public edge, but enterprise RFPs also inspect internal origin TLS, JWT signing keys, and database storage.`,
      remediation:
        'Verify your origin load balancer supports TLS 1.3 and generate a full CycloneDX 1.6 CBOM covering internal services and schemas.',
    });
  }

  // -------------------------------------------------------------------------
  // Pillar 4: Breakage & Fragmentation Resilience (15 points)
  // -------------------------------------------------------------------------
  if (tls.fragmentationRisk === 'low') {
    breakageScore += 15;
  } else if (tls.fragmentationRisk === 'medium') {
    breakageScore += 9;
  } else if (tls.fragmentationRisk === 'high') {
    breakageScore += 0;
    recommendations.push({
      id: 'middlebox-fragmentation',
      severity: 'critical',
      layer: 'transport',
      title: 'Fix middlebox ClientHello fragmentation drop',
      detail: tls.fragmentationNote,
      remediation:
        'Audit firewalls, WAFs, and legacy load balancers in front of this endpoint for TLS 1.3 multi-packet ClientHello inspection bugs; update appliance firmware or move TLS termination to a PQC-capable edge.',
    });
  }

  const pillars: ScorePillars = {
    transport: {
      score: Math.min(45, transportScore),
      max: 45,
      note: tls.supportsHybridMlKem
        ? `${tls.protocol ?? 'TLSv1.3'} + ${tls.negotiatedGroup ?? 'X25519MLKEM768'}`
        : `${tls.protocol ?? 'TLS'} classical-only (missing ML-KEM)`,
    },
    certificates: {
      score: Math.min(20, certScore),
      max: 20,
      note: leafCert
        ? `${leafCert.algorithm} · ${tls.totalCertChainBytes.toLocaleString()} B chain`
        : 'No certificate chain',
    },
    authEdge: {
      score: Math.min(20, authEdgeScore),
      max: 20,
      note: [
        authEdge.hstsEnabled ? 'HSTS on' : 'HSTS missing (-8)',
        authEdge.oidcDiscovered ? 'OIDC exposed' : 'No root OIDC',
      ].join(' · '),
    },
    breakage: {
      score: Math.min(15, breakageScore),
      max: 15,
      note: `${tls.fragmentationRisk} fragmentation risk`,
    },
  };

  const score =
    pillars.transport.score +
    pillars.certificates.score +
    pillars.authEdge.score +
    pillars.breakage.score;

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const grade = scoreToGrade(clampedScore);

  const transportReady = isTls13 && tls.supportsHybridMlKem && tls.fragmentationRisk !== 'high';

  const frameworks: FrameworkAssessment[] = [
    {
      framework: 'NIST IR 8547',
      status: transportReady
        ? authEdge.hasQuantumVulnerableJwtKeys
          ? 'action_needed'
          : 'on_track'
        : 'at_risk',
      nextMilestone: '2030 classical deprecation / 2035 disallowance',
      summary: transportReady
        ? 'External TLS signal: hybrid ML-KEM (FIPS 203) is active in transit; next focus is crypto-agile certificates and ML-DSA (FIPS 204) auth readiness.'
        : 'External TLS signal: public transport still relies on classical key exchange; enable X25519MLKEM768 to mitigate HNDL risk.',
    },
    {
      framework: 'EU NIS2 / DORA',
      status: transportReady
        ? 'on_track'
        : tls.fragmentationRisk === 'high'
          ? 'at_risk'
          : 'action_needed',
      nextMilestone: '2026–2027 PQC inventory & transition roadmaps',
      summary: transportReady
        ? 'External TLS signal aligns with early EU/ANSSI hybrid PQC recommendations; pair with an internal CycloneDX 1.6 CBOM for broader ICT audit evidence.'
        : 'External TLS signal indicates classical-only transport; document a PQC migration plan and hybrid TLS rollout alongside internal inventory.',
    },
    {
      framework: 'India RBI Q-SAFE / CERT-In',
      status: transportReady ? 'on_track' : 'action_needed',
      nextMilestone: 'RBI expert-committee roadmap & 2027 NQM readiness',
      summary: transportReady
        ? 'External TLS signal aligns with India RBI Q-SAFE expert-committee quantum-safe transport roadmap recommendations (informational signal, not formal certification).'
        : 'Classical-only external TLS exposes long-lived sessions to HNDL risk; prioritize hybrid ML-KEM and CBOM discovery per RBI Q-SAFE roadmap guidance.',
    },
  ];

  return {
    score: clampedScore,
    grade,
    pillars,
    frameworks,
    recommendations,
  };
}
