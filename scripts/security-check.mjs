#!/usr/bin/env node
/**
 * Deterministic Static Security & Secret Hygiene Scanner
 * Runs locally (pre-commit) and in CI to prevent secrets and unsafe sinks from entering main.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const stagedOnly = process.argv.includes('--staged');

const FORBIDDEN_FILENAMES = [
  /^\.env$/,
  /^\.env\.local$/,
  /^\.env\.(development|production|test)\.local$/,
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /id_rsa$/i,
  /id_ed25519$/i,
];

const SECRET_PATTERNS = [
  { name: 'GitHub Token', regex: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
  { name: 'GitHub Fine-Grained PAT', regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { name: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Private Key Block', regex: /-----BEGIN (RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g },
  { name: 'Google / Gemini API Key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'Stripe Secret Key', regex: /\bsk_(live|test)_[0-9a-zA-Z]{24,}\b/g },
  { name: 'Supabase Secret Key', regex: /\bsb_secret_[A-Za-z0-9_-]{16,}\b/g },
  { name: 'Resend API Key', regex: /\bre_[A-Za-z0-9_]{20,}\b/g },
  { name: 'Pyss Org CLI API Key', regex: /\b(pyss_live|qt_live)_[a-f0-9]{32,}\b/g },
  { name: 'Hardcoded Supabase Service Role JWT', regex: /SUPABASE_SERVICE_ROLE_KEY\s*=\s*['"]?eyJ[A-Za-z0-9_-]{20,}/g },
];

const DANGEROUS_CODE_PATTERNS = [
  { name: 'eval() call', regex: /\beval\s*\(/g },
  { name: 'new Function() constructor', regex: /\bnew\s+Function\s*\(/g },
  { name: 'dangerouslySetInnerHTML', regex: /\bdangerouslySetInnerHTML\b/g },
  { name: 'Direct innerHTML assignment', regex: /\.innerHTML\s*=/g },
  { name: 'TLS verification disabled (rejectUnauthorized: false)', regex: /rejectUnauthorized\s*:\s*false/g },
  { name: 'NODE_TLS_REJECT_UNAUTHORIZED disabled', regex: /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0/g },
];

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const SELF_PATH = path.normalize('scripts/security-check.mjs');

function getFilesToScan() {
  const args = stagedOnly
    ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR']
    : ['ls-files'];
  const raw = execFileSync('git', args, { encoding: 'utf8' });
  const files = raw
    .split(/\r?\n/)
    .map((f) => f.trim())
    .filter(Boolean);

  if (!stagedOnly) {
    // Also include untracked non-ignored files so local runs catch new files before staging
    const untracked = execFileSync(
      'git',
      ['ls-files', '--others', '--exclude-standard'],
      { encoding: 'utf8' }
    )
      .split(/\r?\n/)
      .map((f) => f.trim())
      .filter(Boolean);
    return Array.from(new Set([...files, ...untracked]));
  }
  return files;
}

function main() {
  const files = getFilesToScan();
  const findings = [];

  for (const relPath of files) {
    const normalized = path.normalize(relPath);
    const base = path.basename(relPath);

    for (const badName of FORBIDDEN_FILENAMES) {
      if (badName.test(base) || badName.test(relPath)) {
        findings.push({
          file: relPath,
          line: 1,
          rule: 'Forbidden secret/env file committed',
        });
      }
    }

    if (normalized === SELF_PATH || !existsSync(relPath)) {
      continue;
    }

    // Skip lockfiles and binaries
    if (
      base === 'package-lock.json' ||
      /\.(png|jpg|jpeg|gif|ico|woff2?|pdf|zip)$/i.test(base)
    ) {
      continue;
    }

    let content;
    try {
      content = readFileSync(relPath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);

    // 1. Secret patterns on all text files
    lines.forEach((lineText, idx) => {
      if (lineText.includes('security-check-ignore')) return;
      for (const pattern of SECRET_PATTERNS) {
        pattern.regex.lastIndex = 0;
        if (pattern.regex.test(lineText)) {
          findings.push({
            file: relPath,
            line: idx + 1,
            rule: `Potential secret detected: ${pattern.name}`,
          });
        }
      }
    });

    // 2. Dangerous sink patterns on code files (excluding tests when explicitly annotated)
    const ext = path.extname(relPath).toLowerCase();
    if (CODE_EXTENSIONS.has(ext)) {
      lines.forEach((lineText, idx) => {
        if (lineText.includes('security-allow:')) return;
        for (const pattern of DANGEROUS_CODE_PATTERNS) {
          pattern.regex.lastIndex = 0;
          if (pattern.regex.test(lineText)) {
            findings.push({
              file: relPath,
              line: idx + 1,
              rule: `Unsafe code pattern: ${pattern.name}`,
            });
          }
        }
      });
    }
  }

  if (findings.length > 0) {
    console.error('\n[SECURITY CHECK FAILED] Found potential vulnerabilities or secrets:\n');
    for (const f of findings) {
      console.error(`  - ${f.file}:${f.line} -> ${f.rule}`);
    }
    console.error('\nResolve these issues before committing or merging.\n');
    process.exit(1);
  }

  console.log(
    `[SECURITY CHECK PASSED] Scanned ${files.length} file(s) with 0 secret or unsafe-sink findings.`
  );
}

main();
