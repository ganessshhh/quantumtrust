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

/**
 * Flags legacy container base images that ship OpenSSL < 3.5 (lacking native X25519MLKEM768).
 */
export function lintDockerfileContent(
  relativeFilePath: string,
  content: string
): SchemaLintFinding[] {
  const findings: SchemaLintFinding[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const tokens = trimmed.split(/\s+/);
    if ((tokens[0] ?? '').toUpperCase() !== 'FROM') continue;

    // Skip optional `--platform=...` flags before the image reference
    let imageToken = '';
    for (let t = 1; t < tokens.length; t++) {
      const tok = tokens[t] ?? '';
      if (tok.startsWith('--')) continue;
      imageToken = tok;
      break;
    }

    const colonIdx = imageToken.lastIndexOf(':');
    if (colonIdx <= 0 || colonIdx === imageToken.length - 1) continue;

    const image = imageToken.slice(0, colonIdx).toLowerCase();
    const tag = imageToken.slice(colonIdx + 1).toLowerCase();
    const shortImage = image.split('/').pop() ?? image;

    let legacyReason: string | null = null;
    let upgradeHint = 'Upgrade to Node 24+ / OpenSSL 3.5+ base image for native X25519MLKEM768 support.';

    if (shortImage === 'node') {
      const major = Number.parseInt(tag.split('.')[0] ?? '', 10);
      if (Number.isFinite(major) && major < 24) {
        legacyReason = `node:${tag} bundles OpenSSL < 3.5 (Node 24.7+ is required for native hybrid ML-KEM).`;
        upgradeHint = 'Upgrade base image to `node:24-slim` or `node:24-alpine` (OpenSSL 3.5+).';
      }
    } else if (shortImage === 'ubuntu') {
      if (tag.startsWith('18.') || tag.startsWith('20.') || tag.startsWith('22.') || tag === 'focal' || tag === 'jammy') {
        legacyReason = `ubuntu:${tag} ships OpenSSL 1.1/3.0 without native ML-KEM (FIPS 203).`;
        upgradeHint = 'Upgrade to Ubuntu 25.04+ / OpenSSL 3.5+ or terminate TLS on a PQC-capable edge.';
      }
    } else if (shortImage === 'debian') {
      if (tag.includes('bullseye') || tag.includes('bookworm') || tag.startsWith('11') || tag.startsWith('12')) {
        legacyReason = `debian:${tag} ships OpenSSL 3.0 without native X25519MLKEM768.`;
        upgradeHint = 'Upgrade to Debian Trixie (13+) with OpenSSL 3.5+ or build OpenSSL 3.5+.';
      }
    } else if (shortImage === 'alpine') {
      const parts = tag.split('.');
      const maj = Number.parseInt(parts[0] ?? '', 10);
      const min = Number.parseInt(parts[1] ?? '', 10);
      if (maj === 3 && Number.isFinite(min) && min <= 21) {
        legacyReason = `alpine:${tag} ships OpenSSL <= 3.3 without native X25519MLKEM768.`;
        upgradeHint = 'Upgrade to `alpine:3.22`+ (OpenSSL 3.5+) for hybrid ML-KEM support.';
      }
    }

    if (legacyReason) {
      findings.push({
        id: `dockerfile-openssl-${relativeFilePath}:${i + 1}`,
        severity: 'warning',
        category: 'dockerfile_openssl_legacy',
        file: relativeFilePath,
        line: i + 1,
        title: `Base image "${shortImage}:${tag}" lacks native OpenSSL 3.5+ PQC support`,
        detail: legacyReason,
        remediation: upgradeHint,
      });
    }
  }

  return findings;
}
