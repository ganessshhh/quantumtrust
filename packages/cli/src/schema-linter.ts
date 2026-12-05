import type { SchemaLintFinding } from './types.js';

const CRYPTO_COLUMN_KEYWORDS = [
  'token',
  'jwt',
  'public_key',
  'pubkey',
  'private_key',
  'signature',
  'sig',
  'cert',
  'certificate',
  'jwks',
  'credential',
  'auth',
  'key_pem',
];

const ML_DSA_MIN_COLUMN_CHARS = 4096;
const NGINX_MIN_HEADER_KB = 16;

function isCryptoColumnName(colName: string): boolean {
  const lower = colName.toLowerCase();
  return CRYPTO_COLUMN_KEYWORDS.some((kw) => lower.includes(kw));
}

export function lintSqlContent(
  relativeFilePath: string,
  content: string
): SchemaLintFinding[] {
  const findings: SchemaLintFinding[] = [];
  const lines = content.split(/\r?\n/);

  // Simple O(n) pattern with zero nested quantifiers (ReDoS-safe)
  const sqlVarChar = /([a-zA-Z_][a-zA-Z0-9_]*)\s+(?:varchar|character\s+varying)\s*\(\s*(\d{1,5})\s*\)/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const match = sqlVarChar.exec(line);
    if (!match) continue;

    const colName = match[1] ?? '';
    const size = Number.parseInt(match[2] ?? '0', 10);
    if (!isCryptoColumnName(colName) || !Number.isFinite(size)) continue;

    if (size < ML_DSA_MIN_COLUMN_CHARS) {
      findings.push({
        id: `sql-varchar-${relativeFilePath}:${i + 1}`,
        severity: size < 2048 ? 'critical' : 'warning',
        category: 'sql_truncation',
        file: relativeFilePath,
        line: i + 1,
        title: `SQL column "${colName}" VARCHAR(${size}) will truncate PQC keys/tokens`,
        detail: `Column "${colName}" is capped at ${size} chars. ML-DSA-65 public keys (~2.6 KB base64), signatures (~4.4 KB), and PQC JWTs (~4.8 KB) exceed this limit.`,
        remediation: `Change "${colName}" from VARCHAR(${size}) to TEXT (Postgres) or VARCHAR(8192) / MEDIUMTEXT before migrating to ML-DSA.`,
      });
    }
  }

  return findings;
}

export function lintPrismaContent(
  relativeFilePath: string,
  content: string
): SchemaLintFinding[] {
  const findings: SchemaLintFinding[] = [];
  const lines = content.split(/\r?\n/);

  const prismaVarChar = /^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s+String\b.*@db\.VarChar\(\s*(\d{1,5})\s*\)/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const match = prismaVarChar.exec(line);
    if (!match) continue;

    const fieldName = match[1] ?? '';
    const size = Number.parseInt(match[2] ?? '0', 10);
    if (!isCryptoColumnName(fieldName) || !Number.isFinite(size)) continue;

    if (size < ML_DSA_MIN_COLUMN_CHARS) {
      findings.push({
        id: `prisma-varchar-${relativeFilePath}:${i + 1}`,
        severity: size < 2048 ? 'critical' : 'warning',
        category: 'prisma_truncation',
        file: relativeFilePath,
        line: i + 1,
        title: `Prisma field "${fieldName}" @db.VarChar(${size}) risks PQC truncation`,
        detail: `Field "${fieldName}" is constrained to ${size} chars, smaller than ML-DSA-65 signatures (~4.4 KB) and PQC JWTs (~4.8 KB).`,
        remediation: `Switch "${fieldName}" to @db.Text in schema.prisma and generate a safe migration.`,
      });
    }
  }

  return findings;
}

export function lintNginxContent(
  relativeFilePath: string,
  content: string
): SchemaLintFinding[] {
  const findings: SchemaLintFinding[] = [];
  const lines = content.split(/\r?\n/);

  const headerBufRegex = /large_client_header_buffers\s+(\d{1,3})\s+(\d{1,4})([kKmM])\s*;/;
  const sslProtocolsRegex = /ssl_protocols\s+([^;]+);/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.trimStart().startsWith('#')) continue;

    const bufMatch = headerBufRegex.exec(line);
    if (bufMatch) {
      const sizeNum = Number.parseInt(bufMatch[2] ?? '0', 10);
      const unit = (bufMatch[3] ?? 'k').toLowerCase();
      const sizeKb = unit === 'm' ? sizeNum * 1024 : sizeNum;
      if (sizeKb < NGINX_MIN_HEADER_KB) {
        findings.push({
          id: `nginx-header-${relativeFilePath}:${i + 1}`,
          severity: 'warning',
          category: 'nginx_header_bloat',
          file: relativeFilePath,
          line: i + 1,
          title: `Nginx large_client_header_buffers (${sizeKb}k) risks HTTP 431 with ML-DSA JWTs`,
          detail: `Current buffer size is ${sizeKb}k. ML-DSA-65 Authorization headers (~4.8 KB+) combined with cookies often exceed 8 KB buffers.`,
          remediation: 'Increase to `large_client_header_buffers 4 16k;` or `4 32k;` in your Nginx server/http block.',
        });
      }
    }

    const sslMatch = sslProtocolsRegex.exec(line);
    if (sslMatch) {
      const protocols = sslMatch[1] ?? '';
      if (!protocols.includes('TLSv1.3')) {
        findings.push({
          id: `nginx-tls13-${relativeFilePath}:${i + 1}`,
          severity: 'critical',
          category: 'nginx_tls_legacy',
          file: relativeFilePath,
          line: i + 1,
          title: 'Nginx ssl_protocols does not enable TLSv1.3',
          detail: 'Hybrid post-quantum key exchange (X25519MLKEM768) requires TLS 1.3.',
          remediation: 'Update directive to `ssl_protocols TLSv1.2 TLSv1.3;` on OpenSSL 3.5+.',
        });
      }
    }
  }

  return findings;
}
