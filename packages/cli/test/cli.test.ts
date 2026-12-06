/* eslint-disable security/detect-non-literal-fs-filename -- isolated temp test directory fixtures */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  lintDockerfileContent,
  lintNginxContent,
  lintPrismaContent,
  lintSqlContent,
  scanRepository,
} from '../dist/index.js';

describe('@pyss/cli CBOM & Smart Noise Filter', () => {
  it('classifies quantum-vulnerable vs quantum-safe primitives and leaks zero source code', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'qt-cli-test-'));
    try {
      const secretSentinel = 'SUPER_SECRET_PROPRIETARY_BUSINESS_LOGIC_12345';
      writeFileSync(
        path.join(tmpDir, 'auth.ts'),
        `// ${secretSentinel}\nconst alg = 'RS256';\nconst cipher = 'aes-256-gcm';\nconst hash = 'sha256';\n`
      );
      writeFileSync(
        path.join(tmpDir, 'schema.sql'),
        `CREATE TABLE user_tokens (\n  id uuid primary key,\n  jwt_token VARCHAR(255) NOT NULL,\n  display_name VARCHAR(120)\n);\n`
      );
      writeFileSync(
        path.join(tmpDir, 'schema.prisma'),
        `model ApiKey {\n  id String @id\n  public_key String @db.VarChar(512)\n}\n`
      );
      writeFileSync(
        path.join(tmpDir, 'nginx.conf'),
        `server {\n  ssl_protocols TLSv1.2;\n  large_client_header_buffers 4 8k;\n}\n`
      );

      const summary = scanRepository(tmpDir, { repoName: 'acme/payments' });

      assert.equal(summary.cyclonedxCbom.bomFormat, 'CycloneDX');
      assert.equal(summary.cyclonedxCbom.specVersion, '1.6');
      assert.ok(summary.quantumVulnerableCount >= 1, 'Should flag RS256 as quantum-vulnerable');
      assert.ok(summary.quantumSafeCount >= 2, 'Should mark AES-256-GCM and SHA-256 quantum-safe');
      assert.equal(summary.schemaLintFindings.length, 4);

      // Privacy guarantee: customer source code / secret sentinel must NEVER appear in serialized output
      const serialized = JSON.stringify(summary);
      assert.equal(serialized.includes(secretSentinel), false);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('@pyss/cli PQC Size-Bloat Linters', () => {
  it('flags narrow SQL VARCHAR columns for tokens/keys while ignoring non-crypto columns', () => {
    const sql = `
      CREATE TABLE keys (
        username VARCHAR(64),
        public_key VARCHAR(512),
        cert_pem TEXT
      );
    `;
    const findings = lintSqlContent('migrations/001.sql', sql);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.category, 'sql_truncation');
  });

  it('flags narrow Prisma @db.VarChar on crypto fields', () => {
    const prisma = `
      model Session {
        id String @id
        jwtToken String @db.VarChar(1024)
        email String @db.VarChar(255)
      }
    `;
    const findings = lintPrismaContent('prisma/schema.prisma', prisma);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.category, 'prisma_truncation');
  });

  it('flags undersized Nginx header buffers and missing TLSv1.3', () => {
    const nginx = `
      http {
        large_client_header_buffers 4 8k;
        ssl_protocols TLSv1.2;
      }
    `;
    const findings = lintNginxContent('deploy/nginx.conf', nginx);
    assert.equal(findings.length, 2);
    assert.deepEqual(
      findings.map((f) => f.category).sort(),
      ['nginx_header_bloat', 'nginx_tls_legacy']
    );
  });

  it('flags legacy Docker base images lacking native OpenSSL 3.5+ PQC support', () => {
    const legacyDocker = `
      FROM node:20-alpine AS builder
      FROM ubuntu:22.04
      FROM node:24-slim AS modern
    `;
    const findings = lintDockerfileContent('Dockerfile', legacyDocker);
    assert.equal(findings.length, 2);
    assert.equal(findings[0]?.category, 'dockerfile_openssl_legacy');
    assert.equal(findings[1]?.category, 'dockerfile_openssl_legacy');
  });
});
