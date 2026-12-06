import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import type { PqcScanReport } from '@pyss/pqc-scanner';
import { buildDriftAlertEmail, validateWebhookUrlSyntax } from '../src/lib/alerts.ts';
import {
  detectScanDrift,
  filterAlertableDrifts,
  isDomainDueForMonitor,
} from '../src/lib/drift.ts';
import {
  buildCycloneDxFromScans,
  buildRfpQuestionnaireCsv,
  computeEvidenceDigest,
  sanitizeCsvCell,
} from '../src/lib/exports.ts';
import { LeadRequestSchema } from '../src/lib/lead-schema.ts';
import { verifyCronAuthorization } from '../src/lib/monitor-runner.ts';
import { buildFounderAlertEmail, escapeHtml } from '../src/lib/notify.ts';
import { hashApiKey, verifyApiKeyHash } from '../src/lib/org-store.ts';
import { buildExecutivePdfReport, sanitizePdfText } from '../src/lib/pdf-report.ts';
import { getPlanEntitlements, normalizePlanTier } from '../src/lib/plans.ts';
import { detectPrimaryPlaybookId, getStackPlaybooks } from '../src/lib/playbooks.ts';
import { FixedWindowRateLimiter } from '../src/lib/rate-limit.ts';
import {
  RAZORPAY_REFUND_ID_REGEX,
  evaluateRefundWebhook,
  getRazorpayPlanAmount,
  getRazorpayPlanAmountPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../src/lib/razorpay.ts';
import {
  filterCuratedScans,
  isSandboxOrDisposableDomain,
  isValidReportId,
} from '../src/lib/store.ts';
import { extractApexSubdomains } from '../src/lib/subdomains.ts';
import { escapeXml, renderPqcBadgeSvg } from '../src/lib/svg-badge.ts';

function makeMockReport(overrides: {
  id?: string;
  score?: number;
  grade?: PqcScanReport['grade'];
  supportsHybridMlKem?: boolean;
  totalCertChainBytes?: number;
}): PqcScanReport {
  return {
    id: overrides.id ?? '550e8400-e29b-41d4-a716-446655440000',
    domain: 'api.example.com',
    port: 443,
    scannedAt: '2026-12-05T06:00:00Z',
    opensslVersion: '3.5.9',
    score: overrides.score ?? 96,
    grade: overrides.grade ?? 'A+',
    tls: {
      reachable: true,
      supportsHybridMlKem: overrides.supportsHybridMlKem ?? true,
      negotiatedGroup: overrides.supportsHybridMlKem === false ? 'X25519' : 'X25519MLKEM768',
      fragmentationRisk: 'low',
      fragmentationNote: 'OK',
      certificateChain: [],
      totalCertChainBytes: overrides.totalCertChainBytes ?? 4_200,
    },
    authEdge: {
      edgeProvider: 'Cloudflare',
      serverHeader: 'cloudflare',
      hstsEnabled: true,
      oidcDiscovered: false,
      jwksAlgorithms: [],
      hasQuantumVulnerableJwtKeys: false,
      projectedMlDsa65JwtBytes: 0,
      cookie4KbRisk: 'low',
      header8KbRisk: 'low',
    },
    frameworks: [],
    recommendations: [],
  };
}

describe('Web App Security Controls', () => {
  it('enforces per-IP rate limiting and resets after window expires', () => {
    const limiter = new FixedWindowRateLimiter(3, 10_000);
    const t0 = 1_000_000;

    assert.equal(limiter.check('1.2.3.4', t0).allowed, true);
    assert.equal(limiter.check('1.2.3.4', t0 + 100).allowed, true);
    assert.equal(limiter.check('1.2.3.4', t0 + 200).allowed, true);

    const blocked = limiter.check('1.2.3.4', t0 + 300);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterSeconds >= 1);

    // Different IP is unaffected
    assert.equal(limiter.check('5.6.7.8', t0 + 300).allowed, true);

    // Original IP resets after window
    assert.equal(limiter.check('1.2.3.4', t0 + 10_001).allowed, true);
  });

  it('strictly validates UUID v4 report IDs and rejects path traversal payloads', () => {
    assert.equal(isValidReportId('550e8400-e29b-41d4-a716-446655440000'), true);

    const maliciousIds = [
      '../package.json',
      '..\\..\\windows\\system32',
      '550e8400-e29b-41d4-a716-446655440000/../../etc/passwd',
      'not-a-uuid',
      '',
      '550e8400-e29b-11d4-a716-446655440000', // UUID v1, not v4
    ];
    for (const id of maliciousIds) {
      assert.equal(isValidReportId(id), false, `Expected "${id}" to be rejected`);
    }
  });

  it('escapes XML/HTML characters in SVG badges to prevent reflected XSS', () => {
    const payload = '<script>alert("xss")</script>&\'';
    const escaped = escapeXml(payload);
    assert.equal(escaped.includes('<script>'), false);
    assert.equal(escaped.includes('&lt;script&gt;'), true);

    const svg = renderPqcBadgeSvg(payload, 'A+ (98/100)', 'A+');
    assert.equal(svg.includes('<script>'), false);
    assert.equal(svg.startsWith('<svg '), true);
  });

  it('validates /api/leads payloads strictly and rejects extra fields or bad inputs', () => {
    const valid = LeadRequestSchema.safeParse({
      email: 'cto@example.com',
      companyName: 'Acme Corp',
      domain: 'acme.com',
      targetFramework: 'NIST IR 8547',
      notes: 'Need CBOM for enterprise review.',
      scanId: '550e8400-e29b-41d4-a716-446655440000',
      website: '',
    });
    assert.equal(valid.success, true);

    assert.equal(
      LeadRequestSchema.safeParse({
        email: 'not-an-email',
        companyName: 'Acme',
        targetFramework: 'Multiple',
      }).success,
      false
    );

    assert.equal(
      LeadRequestSchema.safeParse({
        email: 'cto@example.com',
        companyName: 'Acme',
        targetFramework: 'Invalid Framework',
      }).success,
      false
    );

    assert.equal(
      LeadRequestSchema.safeParse({
        email: 'cto@example.com',
        companyName: 'Acme',
        targetFramework: 'Multiple',
        scanId: '../etc/passwd',
      }).success,
      false
    );

    // Strict mode rejects unexpected mass-assignment properties
    assert.equal(
      LeadRequestSchema.safeParse({
        email: 'cto@example.com',
        companyName: 'Acme',
        targetFramework: 'Multiple',
        isAdmin: true,
      }).success,
      false
    );
  });

  it('escapes HTML injection payloads in founder alert emails', () => {
    const email = buildFounderAlertEmail(
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'lead@example.com',
        companyName: '<img src=x onerror=alert(1)>',
        domain: 'example.com',
        targetFramework: 'NIST IR 8547',
        notes: '<a href="https://evil.test">click</a>',
        scanId: '550e8400-e29b-41d4-a716-446655440000',
        createdAt: '2026-12-04T00:00:00Z',
      },
      'https://pyss.site'
    );

    assert.equal(escapeHtml('<script>').includes('<script>'), false);
    assert.equal(email.html.includes('<img '), false);
    assert.equal(email.html.includes('&lt;img '), true);
    assert.equal(email.html.includes('https://pyss.site/report/550e8400-e29b-41d4-a716-446655440000'), true);
  });

  it('neutralizes CSV formula injection payloads and verifies SHA-256 CLI API key hashes', () => {
    assert.equal(sanitizeCsvCell('=CMD|\' /C calc\'!A0'), '"\'=CMD|\' /C calc\'!A0"');
    assert.equal(sanitizeCsvCell('+1+1'), '"\'+1+1"');
    assert.equal(sanitizeCsvCell('-2+3'), '"\'-2+3"');
    assert.equal(sanitizeCsvCell('@SUM(1,2)'), '"\'@SUM(1,2)"');
    assert.equal(sanitizeCsvCell('Normal "quoted" text'), '"Normal ""quoted"" text"');

    const cbom = buildCycloneDxFromScans('example.com', []);
    assert.equal(cbom['bomFormat'], 'CycloneDX');
    assert.equal(cbom['specVersion'], '1.6');

    const sampleKey = ['pyss', 'live', '0123456789abcdef0123456789abcdef0123456789abcdef'].join('_');
    const hash = hashApiKey(sampleKey);
    assert.equal(hash.length, 64);
    assert.equal(verifyApiKeyHash(sampleKey, hash), true);
    assert.equal(verifyApiKeyHash('pyss_live_wrong_key', hash), false);
  });

  it('detects PQC regressions, cert bloat, and positive milestones accurately', () => {
    const baseline = makeMockReport({
      score: 96,
      grade: 'A+',
      supportsHybridMlKem: true,
      totalCertChainBytes: 4_200,
    });
    const regressed = makeMockReport({
      score: 62,
      grade: 'C',
      supportsHybridMlKem: false,
      totalCertChainBytes: 15_400,
    });

    const drifts = detectScanDrift(baseline, regressed, { minScoreDrop: 5 });
    const types = drifts.map((d) => d.eventType);
    assert.equal(types.includes('mlkem_lost'), true);
    assert.equal(types.includes('grade_drop'), true);
    assert.equal(types.includes('cert_bloat'), true);

    const filteredNoMlKem = filterAlertableDrifts(drifts, {
      alertOnMlKemLoss: false,
      alertOnScoreDrop: true,
    });
    assert.equal(
      filteredNoMlKem.some((d) => d.eventType === 'mlkem_lost'),
      false
    );
    assert.equal(
      filteredNoMlKem.some((d) => d.eventType === 'grade_drop'),
      true
    );

    const improved = detectScanDrift(regressed, baseline);
    assert.equal(
      improved.some((d) => d.eventType === 'mlkem_gained' && d.severity === 'info'),
      true
    );
    assert.equal(
      filterAlertableDrifts(improved, { alertOnMlKemLoss: true, alertOnScoreDrop: true }).length,
      0
    );
  });

  it('schedules daily, weekly, and manual domains deterministically', () => {
    const now = Date.parse('2026-12-05T06:00:00Z');
    assert.equal(isDomainDueForMonitor('manual', null, now), false);
    assert.equal(isDomainDueForMonitor('daily', null, now), true);
    assert.equal(isDomainDueForMonitor('daily', '2026-12-05T01:00:00Z', now), false);
    assert.equal(isDomainDueForMonitor('daily', '2026-12-04T06:00:00Z', now), true);
    assert.equal(isDomainDueForMonitor('weekly', '2026-12-02T06:00:00Z', now), false);
    assert.equal(isDomainDueForMonitor('weekly', '2026-11-28T00:00:00Z', now), true);
  });

  it('rejects insecure or SSRF webhook URLs and escapes drift alert email HTML', () => {
    assert.equal(
      validateWebhookUrlSyntax('https://hooks.slack.com/services/T00/B00/XXXX').ok,
      true
    );
    assert.equal(validateWebhookUrlSyntax('http://hooks.slack.com/services/T00').ok, false);
    assert.equal(validateWebhookUrlSyntax('https://localhost/webhook').ok, false);
    assert.equal(validateWebhookUrlSyntax('https://metadata.internal/latest').ok, false);
    assert.equal(validateWebhookUrlSyntax('https://user:pass@hooks.slack.com/x').ok, false);
    assert.equal(validateWebhookUrlSyntax('https://hooks.slack.com:8443/x').ok, false);

    const email = buildDriftAlertEmail(
      {
        organizationName: '<script>alert(1)</script>',
        domain: 'api.example.com',
        currentScanId: '550e8400-e29b-41d4-a716-446655440000',
        drifts: [
          {
            severity: 'critical',
            eventType: 'mlkem_lost',
            summary: '<img src=x onerror=alert(1)>',
            scoreBefore: 96,
            scoreAfter: 60,
          },
        ],
      },
      'https://pyss.site'
    );
    assert.equal(email.html.includes('<script>'), false);
    assert.equal(email.html.includes('<img '), false);
    assert.equal(email.html.includes('&lt;img '), true);
  });

  it('verifies Vercel cron Authorization headers in constant time', () => {
    const secret = 'cron_secret_test_value_1234567890';
    assert.equal(verifyCronAuthorization(`Bearer ${secret}`, secret), true);
    assert.equal(verifyCronAuthorization('Bearer wrong_secret', secret), false);
    assert.equal(verifyCronAuthorization(secret, secret), false);
    assert.equal(verifyCronAuthorization(null, secret), false);
    assert.equal(verifyCronAuthorization(`Bearer ${secret}`, undefined), false);
  });

  it('enforces Free vs Starter vs Pro vs Enterprise plan entitlements cleanly', () => {
    assert.equal(normalizePlanTier('free'), 'free');
    assert.equal(normalizePlanTier('starter'), 'starter');
    assert.equal(normalizePlanTier('rfp_pack'), 'pro');
    assert.equal(normalizePlanTier('PRO'), 'pro');
    assert.equal(normalizePlanTier('enterprise'), 'team');
    assert.equal(normalizePlanTier('unknown_tier'), 'free');

    const free = getPlanEntitlements('free');
    assert.equal(free.maxDomains, 2);
    assert.equal(free.allowScheduledMonitoring, false);
    assert.equal(free.allowWebhookAlerts, false);
    assert.equal(free.allowSubdomainDiscovery, false);
    assert.equal(free.allowVendorTracking, false);
    assert.equal(free.allowPublicTrustPage, false);
    assert.equal(free.allowPdfAuditPack, false);

    const starter = getPlanEntitlements('starter');
    assert.equal(starter.maxDomains, 10);
    assert.equal(starter.priceMonthlyUsd, 24);
    assert.equal(starter.allowScheduledMonitoring, true);
    assert.equal(starter.allowWebhookAlerts, true);
    assert.equal(starter.allowSubdomainDiscovery, true);
    assert.equal(starter.allowVendorTracking, false);
    assert.equal(starter.allowPublicTrustPage, false);
    assert.equal(starter.allowPdfAuditPack, false);

    const pro = getPlanEntitlements('pro');
    assert.equal(pro.maxDomains, 50);
    assert.equal(pro.priceMonthlyUsd, 99);
    assert.equal(pro.allowScheduledMonitoring, true);
    assert.equal(pro.allowWebhookAlerts, true);
    assert.equal(pro.allowSubdomainDiscovery, true);
    assert.equal(pro.allowVendorTracking, true);
    assert.equal(pro.allowPublicTrustPage, true);
    assert.equal(pro.allowPdfAuditPack, true);

    const team = getPlanEntitlements('team');
    assert.equal(team.maxDomains, 100);
    assert.equal(team.priceMonthlyUsd, 349);
  });

  it('generates a valid Executive PDF Audit Pack and sanitizes Unicode safely', async () => {
    assert.equal(sanitizePdfText('Score 96 → 62 — ≥ 14 KB 🚀'), 'Score 96 -> 62 - >= 14 KB');

    const report = makeMockReport({
      score: 68,
      grade: 'C',
      supportsHybridMlKem: false,
      totalCertChainBytes: 15_200,
    });
    report.recommendations = [
      {
        id: 'enable-mlkem',
        severity: 'critical',
        layer: 'transport',
        title: 'Enable Hybrid ML-KEM (X25519MLKEM768) — Action Required',
        detail: 'Endpoint only negotiated classical X25519.',
        remediation: 'Upgrade TLS terminator to OpenSSL 3.5+ or enable Cloudflare PQC edge.',
      },
    ];

    const pdfBytes = await buildExecutivePdfReport({
      subjectName: 'Acme Fintech — Global™',
      reports: [report],
      appBaseUrl: 'https://pyss.site',
      verificationUrl: 'https://pyss.site/trust/acme-fintech',
    });

    assert.ok(pdfBytes.byteLength > 1_500, 'Expected non-trivial PDF output');
    const header = Buffer.from(pdfBytes.subarray(0, 5)).toString('ascii');
    assert.equal(header, '%PDF-');
  });

  it('verifies Razorpay payment and webhook HMAC-SHA256 signatures in constant time', () => {
    const keySecret = 'rzp_test_secret_1234567890';
    const orderId = 'order_PyssTest12345';
    const paymentId = 'pay_PyssTest98765';
    const validSig = createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`, 'utf8')
      .digest('hex');

    assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, validSig, keySecret), true);
    assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, 'deadbeef', keySecret), false);
    assert.equal(
      verifyRazorpayPaymentSignature(orderId, 'pay_Tampered99999', validSig, keySecret),
      false
    );

    const webhookSecret = 'pyss_whsec_test_987654321';
    const rawBody = JSON.stringify({ event: 'order.paid', payload: { order: { entity: { id: orderId } } } });
    const validWebhookSig = createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex');

    assert.equal(verifyRazorpayWebhookSignature(rawBody, validWebhookSig, webhookSecret), true);
    assert.equal(verifyRazorpayWebhookSignature(`${rawBody} `, validWebhookSig, webhookSecret), false);
    assert.equal(verifyRazorpayWebhookSignature(rawBody, null, webhookSecret), false);
    assert.equal(verifyRazorpayWebhookSignature(rawBody, validWebhookSig, undefined), false);

    assert.equal(getRazorpayPlanAmountPaise('starter'), 199_900);
    assert.equal(getRazorpayPlanAmountPaise('pro'), 829_900);
    assert.equal(getRazorpayPlanAmountPaise('team'), 2_929_900);
    assert.equal(getRazorpayPlanAmountPaise('audit_sprint'), 8_199_900);
    assert.equal(getRazorpayPlanAmount('starter', 'USD'), 2_400);
    assert.equal(getRazorpayPlanAmount('pro', 'USD'), 9_900);
    assert.equal(getRazorpayPlanAmount('team', 'USD'), 34_900);
    assert.equal(getRazorpayPlanAmount('audit_sprint', 'USD'), 97_500);
  });

  it('evaluates Razorpay refund webhooks safely (full downgrades, partial ignored)', () => {
    assert.equal(RAZORPAY_REFUND_ID_REGEX.test('rfnd_PyssTest123456'), true);
    assert.equal(RAZORPAY_REFUND_ID_REGEX.test('invalid_ref'), false);

    const fullRefund = evaluateRefundWebhook({
      event: 'refund.processed',
      payload: {
        payment: {
          entity: {
            id: 'pay_PyssFull12345',
            amount: 829_900,
            notes: { org_id: '550e8400-e29b-41d4-a716-446655440000' },
          },
        },
        refund: {
          entity: {
            id: 'rfnd_PyssFull12345',
            payment_id: 'pay_PyssFull12345',
            amount: 829_900,
          },
        },
      },
    });
    assert.equal(fullRefund.shouldDowngrade, true);
    assert.equal(fullRefund.orgId, '550e8400-e29b-41d4-a716-446655440000');
    assert.equal(fullRefund.paymentId, 'pay_PyssFull12345');
    assert.equal(fullRefund.refundId, 'rfnd_PyssFull12345');

    const partialRefund = evaluateRefundWebhook({
      event: 'refund.processed',
      payload: {
        payment: { entity: { id: 'pay_PyssPart12345', amount: 829_900 } },
        refund: { entity: { id: 'rfnd_PyssPart12345', payment_id: 'pay_PyssPart12345', amount: 100_000 } },
      },
    });
    assert.equal(partialRefund.shouldDowngrade, false);

    const nonRefund = evaluateRefundWebhook({ event: 'payment.captured' });
    assert.equal(nonRefund.shouldDowngrade, false);
  });

  it('uses honest external TLS alignment wording and SHA-256 digests in exports', () => {
    const report = makeMockReport({ score: 96, grade: 'A+', supportsHybridMlKem: true });
    report.tls.protocol = 'TLSv1.3';
    const csv = buildRfpQuestionnaireCsv('Acme Corp', [report], 'https://www.pyss.site');
    assert.equal(csv.includes('"Aligned (External TLS)"'), true);
    assert.equal(csv.includes('"Compliant"'), false);

    const digest = computeEvidenceDigest([report]);
    assert.equal(digest.length, 64);
    const cbom = buildCycloneDxFromScans('Acme Corp', [report]);
    const meta = cbom['metadata'] as { properties?: Array<{ name: string; value: string }> };
    assert.equal(
      meta.properties?.some((p) => p.name === 'pyss:evidence_sha256' && p.value === digest),
      true
    );
  });

  it('filters sandbox/disposable hosts and deduplicates curated homepage scans', () => {
    assert.equal(isSandboxOrDisposableDomain('my-demo.pages.dev'), true);
    assert.equal(isSandboxOrDisposableDomain('preview-123.vercel.app'), true);
    assert.equal(isSandboxOrDisposableDomain('api.stripe.com'), false);

    const r1 = { ...makeMockReport({ id: '550e8400-e29b-41d4-a716-446655440001' }), domain: 'demo.pages.dev' };
    const r2 = { ...makeMockReport({ id: '550e8400-e29b-41d4-a716-446655440002' }), domain: 'stripe.com' };
    const r3 = { ...makeMockReport({ id: '550e8400-e29b-41d4-a716-446655440003' }), domain: 'stripe.com' };
    const r4 = { ...makeMockReport({ id: '550e8400-e29b-41d4-a716-446655440004' }), domain: 'github.com' };

    const curated = filterCuratedScans([r1, r2, r3, r4], 7);
    assert.deepEqual(
      curated.map((r) => r.domain),
      ['stripe.com', 'github.com']
    );
  });

  it('matches stack-specific remediation playbooks and parses CT-log subdomains safely', () => {
    assert.equal(detectPrimaryPlaybookId('Cloudflare', 'cloudflare'), 'cloudflare');
    assert.equal(detectPrimaryPlaybookId('AWS CloudFront', 'AmazonS3'), 'aws');
    assert.equal(detectPrimaryPlaybookId(null, 'envoy'), 'envoy');
    assert.equal(detectPrimaryPlaybookId(null, 'HAProxy'), 'haproxy');
    assert.equal(detectPrimaryPlaybookId(null, 'nginx/1.25'), 'nginx');

    const playbooks = getStackPlaybooks('api.acme.com');
    assert.equal(playbooks.length, 5);
    assert.equal(playbooks.some((p) => p.snippet.includes('X25519MLKEM768')), true);

    const subs = extractApexSubdomains(
      [
        { name_value: '*.api.acme.com\nauth.acme.com\nevil.com\nlocalhost' },
        { common_name: 'staging.acme.com' },
        { common_name: 'acme.com' },
      ],
      'acme.com',
      25
    );
    assert.deepEqual(subs, ['acme.com', 'api.acme.com', 'auth.acme.com', 'staging.acme.com']);
  });
});
