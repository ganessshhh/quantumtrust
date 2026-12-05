import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCycloneDxFromScans, sanitizeCsvCell } from '../src/lib/exports.ts';
import { LeadRequestSchema } from '../src/lib/lead-schema.ts';
import { buildFounderAlertEmail, escapeHtml } from '../src/lib/notify.ts';
import { hashApiKey, verifyApiKeyHash } from '../src/lib/org-store.ts';
import { FixedWindowRateLimiter } from '../src/lib/rate-limit.ts';
import { isValidReportId } from '../src/lib/store.ts';
import { escapeXml, renderPqcBadgeSvg } from '../src/lib/svg-badge.ts';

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
      'https://quantumtrust.vercel.app'
    );

    assert.equal(escapeHtml('<script>').includes('<script>'), false);
    assert.equal(email.html.includes('<img '), false);
    assert.equal(email.html.includes('&lt;img '), true);
    assert.equal(email.html.includes('https://quantumtrust.vercel.app/report/550e8400-e29b-41d4-a716-446655440000'), true);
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

    const sampleKey = ['qt', 'live', '0123456789abcdef0123456789abcdef0123456789abcdef'].join('_');
    const hash = hashApiKey(sampleKey);
    assert.equal(hash.length, 64);
    assert.equal(verifyApiKeyHash(sampleKey, hash), true);
    assert.equal(verifyApiKeyHash('qt_live_wrong_key', hash), false);
  });
});
