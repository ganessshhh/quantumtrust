import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createProberServer, verifyBearerSecret } from '../dist/server.js';

const TEST_SECRET = 'test-secret-0123456789abcdef0123456789abcdef';

describe('Prober Bearer Auth', () => {
  it('verifies valid tokens and rejects invalid or missing tokens in constant time', () => {
    assert.equal(verifyBearerSecret(`Bearer ${TEST_SECRET}`, TEST_SECRET), true);
    assert.equal(verifyBearerSecret(undefined, TEST_SECRET), false);
    assert.equal(verifyBearerSecret('', TEST_SECRET), false);
    assert.equal(verifyBearerSecret('Basic abc', TEST_SECRET), false);
    assert.equal(verifyBearerSecret('Bearer wrong-token', TEST_SECRET), false);
    assert.equal(verifyBearerSecret(`Bearer ${TEST_SECRET}`, ''), false);
  });
});

describe('Prober HTTP Security Endpoints', () => {
  const server = createProberServer({ secret: TEST_SECRET, region: 'test-region' });
  let baseUrl = '';

  before(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('serves OpenSSL version and region on GET /health', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { ok: boolean; openssl: string; region: string };
    assert.equal(data.ok, true);
    assert.equal(data.region, 'test-region');
    assert.ok(data.openssl.startsWith('3.'));
  });

  it('rejects unauthenticated and wrongly authenticated POST /probe requests', async () => {
    const unauth = await fetch(`${baseUrl}/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: 'cloudflare.com' }),
    });
    assert.equal(unauth.status, 401);

    const wrong = await fetch(`${baseUrl}/probe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer invalid-secret',
      },
      body: JSON.stringify({ domain: 'cloudflare.com' }),
    });
    assert.equal(wrong.status, 401);
  });

  it('blocks SSRF targets and disallowed ports over HTTP', async () => {
    const ssrf = await fetch(`${baseUrl}/probe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TEST_SECRET}`,
      },
      body: JSON.stringify({ domain: '169.254.169.254' }),
    });
    assert.equal(ssrf.status, 403);

    const badPort = await fetch(`${baseUrl}/probe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TEST_SECRET}`,
      },
      body: JSON.stringify({ domain: 'example.com', port: 22 }),
    });
    assert.equal(badPort.status, 400);
  });

  it('rejects oversized payloads with 413', async () => {
    const oversized = 'a'.repeat(5000);
    const res = await fetch(`${baseUrl}/probe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TEST_SECRET}`,
      },
      body: JSON.stringify({ domain: oversized }),
    });
    assert.equal(res.status, 413);
  });
});
