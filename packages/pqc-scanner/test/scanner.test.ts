import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TargetValidationError,
  detectEdgeProvider,
  evaluateScan,
  isBlockedIp,
  normalizeDomainInput,
  scoreToGrade,
} from '../dist/index.js';
import type { AuthEdgeProbeResult, TlsProbeResult } from '../dist/index.js';

describe('SSRF IP Blocklist Protection', () => {
  it('blocks private, loopback, link-local, metadata, CGNAT, and reserved IPv4 ranges', () => {
    const blockedV4 = [
      '0.0.0.0',
      '0.1.2.3',
      '10.0.0.1',
      '10.255.255.254',
      '100.64.0.1',
      '100.127.255.254',
      '127.0.0.1',
      '127.12.34.56',
      '169.254.169.254', // Cloud IMDS
      '169.254.0.1',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.0.1',
      '192.168.1.100',
      '192.0.2.1',
      '198.18.0.1',
      '224.0.0.1',
      '240.0.0.1',
      '255.255.255.255',
    ];
    for (const ip of blockedV4) {
      assert.equal(isBlockedIp(ip), true, `Expected IPv4 ${ip} to be blocked`);
    }
  });

  it('allows public routable IPv4 addresses', () => {
    const allowedV4 = ['1.1.1.1', '8.8.8.8', '93.184.216.34', '172.32.0.1', '100.63.255.255'];
    for (const ip of allowedV4) {
      assert.equal(isBlockedIp(ip), false, `Expected public IPv4 ${ip} to be allowed`);
    }
  });

  it('blocks IPv6 loopback, ULA, link-local, multicast, and IPv4-mapped/NAT64/6to4 bypasses', () => {
    const blockedV6 = [
      '::',
      '::1',
      'fc00::1',
      'fd12:3456:789a::1',
      'fe80::1',
      'fe80::1%eth0',
      'ff02::1',
      '2001:db8::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      '::ffff:10.0.0.1',
      '::ffff:192.168.1.1',
      '::ffff:7f00:1',
      '64:ff9b::127.0.0.1',
      '64:ff9b::169.254.169.254',
      '2002:7f00:0001::1',
      '2002:0a00:0001::1',
      '2001:0000:4136:e378:8000:63bf:3fff:fdd2', // Teredo
    ];
    for (const ip of blockedV6) {
      assert.equal(isBlockedIp(ip), true, `Expected IPv6 ${ip} to be blocked`);
    }
  });

  it('allows public global unicast IPv6 addresses', () => {
    const allowedV6 = ['2606:4700:4700::1111', '2001:4860:4860::8888'];
    for (const ip of allowedV6) {
      assert.equal(isBlockedIp(ip), false, `Expected public IPv6 ${ip} to be allowed`);
    }
  });
});

describe('Domain Input Sanitization & Hardening', () => {
  it('normalizes valid domains and strips URL paths safely', () => {
    assert.deepEqual(normalizeDomainInput('Cloudflare.COM.'), {
      domain: 'cloudflare.com',
      port: 443,
    });
    assert.deepEqual(
      normalizeDomainInput('https://api.example.org/v1/health?foo=bar'),
      {
        domain: 'api.example.org',
        port: 443,
      }
    );
    assert.deepEqual(normalizeDomainInput('https://app.example.org:8443'), {
      domain: 'app.example.org',
      port: 8443,
    });
  });

  it('rejects IP literals, internal hosts, credentials, control chars, and disallowed ports', () => {
    const maliciousInputs = [
      '',
      '   ',
      'localhost',
      'metadata.google.internal',
      'printer.local',
      'db.lan',
      '127.0.0.1',
      '169.254.169.254',
      'http://[::1]/',
      '0x7f000001',
      '2130706433',
      'https://user:pass@example.com',
      'https://example.com:22',
      'https://example.com:6379',
      ['javascript', 'alert(1)'].join(':'),
      'example.com\r\nX-Injected: 1',
      'file:///etc/passwd',
    ];
    for (const bad of maliciousInputs) {
      assert.throws(
        () => normalizeDomainInput(bad),
        (err: unknown) => err instanceof TargetValidationError,
        `Expected input "${bad}" to be rejected`
      );
    }
  });
});

describe('Edge Detection & Deterministic Scoring', () => {
  it('detects major CDN/edge providers from HTTP headers', () => {
    assert.equal(detectEdgeProvider({ 'cf-ray': '8a1234-BOM' }), 'Cloudflare');
    assert.equal(detectEdgeProvider({ 'x-amz-cf-id': 'abc123' }), 'AWS CloudFront');
    assert.equal(detectEdgeProvider({ 'x-azure-ref': 'ref123' }), 'Azure Front Door');
    assert.equal(detectEdgeProvider({ 'x-vercel-id': 'bom1::abc' }), 'Vercel Edge');
    assert.equal(detectEdgeProvider({}), null);
  });

  it('scores a modern hybrid ML-KEM TLS 1.3 endpoint as Grade A+', () => {
    const tls: TlsProbeResult = {
      reachable: true,
      resolvedIp: '1.1.1.1',
      protocol: 'TLSv1.3',
      cipher: 'TLS_AES_256_GCM_SHA384',
      supportsHybridMlKem: true,
      negotiatedGroup: 'X25519MLKEM768',
      hybridHandshakeMs: 32,
      classicalHandshakeMs: 28,
      fragmentationRisk: 'low',
      fragmentationNote: 'Clean',
      certificateChain: [
        {
          subject: 'example.com',
          issuer: 'CA',
          algorithm: 'ECDSA P-256',
          keyBits: 256,
          validFrom: '2026-01-01',
          validTo: '2027-01-01',
          isQuantumSafe: false,
          sizeBytes: 1200,
        },
      ],
      totalCertChainBytes: 2400,
    };

    const authEdge: AuthEdgeProbeResult = {
      edgeProvider: 'Cloudflare',
      serverHeader: 'cloudflare',
      hstsEnabled: true,
      oidcDiscovered: false,
      jwksAlgorithms: [],
      hasQuantumVulnerableJwtKeys: false,
      projectedMlDsa65JwtBytes: 4832,
      cookie4KbRisk: 'unknown',
      header8KbRisk: 'unknown',
    };

    const result = evaluateScan(tls, authEdge);
    assert.ok(result.score >= 95, `Expected score >= 95, got ${result.score}`);
    assert.equal(result.grade, 'A+');
    assert.equal(result.frameworks.length, 3);
  });

  it('flags middlebox fragmentation and classical OIDC JWT bloat properly', () => {
    const tls: TlsProbeResult = {
      reachable: true,
      resolvedIp: '93.184.216.34',
      protocol: 'TLSv1.2',
      cipher: 'TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384',
      supportsHybridMlKem: false,
      negotiatedGroup: 'X25519',
      classicalHandshakeMs: 40,
      fragmentationRisk: 'high',
      fragmentationNote: 'Timed out on ML-KEM ClientHello',
      certificateChain: [
        {
          subject: 'legacy.example.com',
          issuer: 'CA',
          algorithm: 'RSA-2048',
          keyBits: 2048,
          validFrom: '2026-01-01',
          validTo: '2027-01-01',
          isQuantumSafe: false,
          sizeBytes: 1800,
        },
      ],
      totalCertChainBytes: 5400,
    };

    const authEdge: AuthEdgeProbeResult = {
      edgeProvider: null,
      serverHeader: 'nginx',
      hstsEnabled: false,
      oidcDiscovered: true,
      oidcIssuer: 'https://legacy.example.com',
      jwksAlgorithms: ['RS256'],
      hasQuantumVulnerableJwtKeys: true,
      projectedMlDsa65JwtBytes: 4832,
      cookie4KbRisk: 'high',
      header8KbRisk: 'medium',
    };

    const result = evaluateScan(tls, authEdge);
    assert.ok(result.score < 40, `Expected low score < 40, got ${result.score}`);
    assert.equal(result.grade, 'F');
    const ids = result.recommendations.map((r) => r.id);
    assert.ok(ids.includes('upgrade-tls-13'));
    assert.ok(ids.includes('enable-mlkem'));
    assert.ok(ids.includes('middlebox-fragmentation'));
    assert.ok(ids.includes('mldsa-jwt-bloat-risk'));
  });

  it('maps boundary scores to expected letter grades', () => {
    assert.equal(scoreToGrade(100), 'A+');
    assert.equal(scoreToGrade(95), 'A+');
    assert.equal(scoreToGrade(85), 'A');
    assert.equal(scoreToGrade(70), 'B');
    assert.equal(scoreToGrade(55), 'C');
    assert.equal(scoreToGrade(40), 'D');
    assert.equal(scoreToGrade(39), 'F');
  });

  it('matches all 4 worked test vectors published on /methodology', () => {
    const baseCert = (algorithm: string, keyBits: number) => ({
      subject: 'example.com',
      issuer: 'CA',
      algorithm,
      keyBits,
      validFrom: '2026-01-01',
      validTo: '2027-01-01',
      isQuantumSafe: false,
      sizeBytes: 1200,
    });

    // Vector 1: Hybrid ML-KEM on CDN edge -> 100 / A+
    const v1 = evaluateScan(
      {
        reachable: true,
        protocol: 'TLSv1.3',
        supportsHybridMlKem: true,
        negotiatedGroup: 'X25519MLKEM768',
        fragmentationRisk: 'low',
        fragmentationNote: 'OK',
        certificateChain: [baseCert('ECDSA P-256', 256)],
        totalCertChainBytes: 2400,
      },
      {
        edgeProvider: 'Cloudflare',
        serverHeader: 'cloudflare',
        hstsEnabled: true,
        oidcDiscovered: false,
        jwksAlgorithms: [],
        hasQuantumVulnerableJwtKeys: false,
        projectedMlDsa65JwtBytes: 4832,
        cookie4KbRisk: 'unknown',
        header8KbRisk: 'unknown',
      }
    );
    assert.equal(v1.score, 100);
    assert.equal(v1.grade, 'A+');

    // Vector 2: Hybrid ML-KEM on direct origin, no HSTS, RSA-2048 -> 88 / A
    const v2 = evaluateScan(
      {
        reachable: true,
        protocol: 'TLSv1.3',
        supportsHybridMlKem: true,
        negotiatedGroup: 'X25519MLKEM768',
        fragmentationRisk: 'low',
        fragmentationNote: 'OK',
        certificateChain: [baseCert('RSA-2048', 2048)],
        totalCertChainBytes: 3200,
      },
      {
        edgeProvider: null,
        serverHeader: 'nginx',
        hstsEnabled: false,
        oidcDiscovered: false,
        jwksAlgorithms: [],
        hasQuantumVulnerableJwtKeys: false,
        projectedMlDsa65JwtBytes: 4832,
        cookie4KbRisk: 'unknown',
        header8KbRisk: 'unknown',
      }
    );
    assert.equal(v2.score, 88);
    assert.equal(v2.grade, 'A');

    // Vector 3: Classical TLS 1.3 direct origin w/ public OIDC RS256 -> 64 / C
    const v3 = evaluateScan(
      {
        reachable: true,
        protocol: 'TLSv1.3',
        supportsHybridMlKem: false,
        negotiatedGroup: 'X25519',
        fragmentationRisk: 'low',
        fragmentationNote: 'OK',
        certificateChain: [baseCert('ECDSA P-256', 256)],
        totalCertChainBytes: 2400,
      },
      {
        edgeProvider: null,
        serverHeader: 'nginx',
        hstsEnabled: true,
        oidcDiscovered: true,
        jwksAlgorithms: ['RS256'],
        hasQuantumVulnerableJwtKeys: true,
        projectedMlDsa65JwtBytes: 4832,
        cookie4KbRisk: 'high',
        header8KbRisk: 'medium',
      }
    );
    assert.equal(v3.score, 64);
    assert.equal(v3.grade, 'C');

    // Vector 4: Classical TLS 1.2 + ClientHello middlebox drop -> 28 / F
    const v4 = evaluateScan(
      {
        reachable: true,
        protocol: 'TLSv1.2',
        supportsHybridMlKem: false,
        negotiatedGroup: 'X25519',
        fragmentationRisk: 'high',
        fragmentationNote: 'Timed out',
        certificateChain: [baseCert('RSA-2048', 2048)],
        totalCertChainBytes: 3200,
      },
      {
        edgeProvider: null,
        serverHeader: 'nginx',
        hstsEnabled: false,
        oidcDiscovered: false,
        jwksAlgorithms: [],
        hasQuantumVulnerableJwtKeys: false,
        projectedMlDsa65JwtBytes: 4832,
        cookie4KbRisk: 'unknown',
        header8KbRisk: 'unknown',
      }
    );
    assert.equal(v4.score, 28);
    assert.equal(v4.grade, 'F');
  });
});
