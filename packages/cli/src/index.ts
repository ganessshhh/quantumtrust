#!/usr/bin/env node
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCycloneDxCbom, scanCodeForCrypto } from './cbom.js';
import {
  lintDockerfileContent,
  lintNginxContent,
  lintPrismaContent,
  lintSqlContent,
} from './schema-linter.js';
import type { CliScanSummary, CryptoFinding, SchemaLintFinding } from './types.js';

export * from './types.js';
export { buildCycloneDxCbom, scanCodeForCrypto } from './cbom.js';
export {
  lintDockerfileContent,
  lintNginxContent,
  lintPrismaContent,
  lintSqlContent,
} from './schema-linter.js';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  'dist',
  'build',
  'out',
  'coverage',
  '.turbo',
  '.venv',
  '__pycache__',
  'target',
  'vendor',
]);

const CODE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.py',
  '.go',
  '.rs',
  '.java',
  '.kt',
  '.rb',
  '.php',
  '.cs',
  '.yml',
  '.yaml',
  '.json',
]);

const MAX_FILES = 1500;
const MAX_FILE_BYTES = 512 * 1024;

function collectFiles(rootDir: string): string[] {
  const out: string[] = [];

  function walk(dir: string): void {
    if (out.length >= MAX_FILES) return;
    let entries;
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- user-specified local scan directory
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (out.length >= MAX_FILES) break;
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        out.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return out;
}

export function scanRepository(
  targetDir: string,
  options: { repoName?: string; commitSha?: string } = {}
): CliScanSummary {
  const absRoot = path.resolve(targetDir);
  const repoName = options.repoName || path.basename(absRoot);
  const files = collectFiles(absRoot);

  const cryptoFindings: CryptoFinding[] = [];
  const schemaLintFindings: SchemaLintFinding[] = [];
  let scannedFiles = 0;

  for (const absPath of files) {
    const relPath = path.relative(absRoot, absPath).split(path.sep).join('/');
    const ext = path.extname(absPath).toLowerCase();
    const base = path.basename(absPath).toLowerCase();

    const isSql = ext === '.sql';
    const isPrisma = ext === '.prisma';
    const isNginx = base === 'nginx.conf' || (ext === '.conf' && relPath.toLowerCase().includes('nginx'));
    const isDockerfile =
      base === 'dockerfile' || base.startsWith('dockerfile.') || ext === '.dockerfile';
    const isCode = CODE_EXTENSIONS.has(ext) && base !== 'package-lock.json';

    if (!isSql && !isPrisma && !isNginx && !isDockerfile && !isCode) continue;

    let size = 0;
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- bounded local scan path
      size = statSync(absPath).size;
    } catch {
      continue;
    }
    if (size === 0 || size > MAX_FILE_BYTES) continue;

    let content: string;
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- bounded local scan path
      content = readFileSync(absPath, 'utf8');
    } catch {
      continue;
    }

    scannedFiles += 1;

    if (isCode) {
      cryptoFindings.push(...scanCodeForCrypto(relPath, content));
    }
    if (isSql) {
      schemaLintFindings.push(...lintSqlContent(relPath, content));
    }
    if (isPrisma) {
      schemaLintFindings.push(...lintPrismaContent(relPath, content));
    }
    if (isNginx) {
      schemaLintFindings.push(...lintNginxContent(relPath, content));
    }
    if (isDockerfile) {
      schemaLintFindings.push(...lintDockerfileContent(relPath, content));
    }
  }

  const cyclonedxCbom = buildCycloneDxCbom(repoName, cryptoFindings);
  const quantumVulnerableCount = cyclonedxCbom.components.filter((c) =>
    c.properties.some(
      (p) => p.name === 'pyss:quantum_safety' && p.value === 'quantum-vulnerable'
    )
  ).length;
  const quantumSafeCount = cyclonedxCbom.components.length - quantumVulnerableCount;

  return {
    repoName,
    commitSha: options.commitSha,
    scannedFiles,
    quantumVulnerableCount,
    quantumSafeCount,
    schemaLintCount: schemaLintFindings.length,
    cyclonedxCbom,
    schemaLintFindings,
  };
}

export async function uploadScanSummary(
  summary: CliScanSummary,
  apiUrl: string,
  apiToken: string
): Promise<{ ok: boolean; status: number; message: string }> {
  const parsed = new URL(apiUrl);
  const isHttps = parsed.protocol === 'https:';
  const isLocal =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (!isHttps && !isLocal) {
    throw new Error('Upload URL must use HTTPS.');
  }

  const endpoint = new URL('/api/cli/upload', parsed).toString();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiToken}`,
    },
    body: JSON.stringify({
      repoName: summary.repoName,
      commitSha: summary.commitSha,
      cyclonedxCbom: summary.cyclonedxCbom,
      schemaLintFindings: summary.schemaLintFindings,
      quantumVulnerableCount: summary.quantumVulnerableCount,
      quantumSafeCount: summary.quantumSafeCount,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const data = (await res.json().catch(() => null)) as
    | { id?: string; error?: string }
    | null;
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      message: data?.error ?? `Upload failed with HTTP ${res.status}`,
    };
  }
  return {
    ok: true,
    status: res.status,
    message: `Uploaded sanitized CBOM snapshot (${data?.id ?? 'saved'})`,
  };
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  const prefix = `${flag}=`;
  const eq = args.find((a) => a.startsWith(prefix));
  return eq ? eq.slice(prefix.length) : undefined;
}

async function runCli(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === '--help' || command === '-h') {
    console.log(`Pyss CLI v0.1.0 — Post-quantum Yardstick for Security Status (Zero-Source-Code CBOM)

Usage:
  pyss scan [dir] [options]

Options:
  --out <path>       Write sanitized CycloneDX 1.6 CBOM + lint JSON to file
  --repo <name>      Override repository name (defaults to directory name)
  --commit <sha>     Attach git commit SHA metadata
  --upload           Upload sanitized JSON ONLY to Pyss (requires --token)
  --url <apiUrl>     Pyss API base URL (default: https://pyss.site)
  --token <key>      Organization API key (or env PYSS_API_KEY)
`);
    process.exit(0);
  }

  if (command !== 'scan') {
    console.error(`Unknown command: ${command}. Run "pyss --help".`);
    process.exit(1);
  }

  const targetDir = args[1] && !args[1].startsWith('-') ? args[1] : '.';
  const outPath = getFlagValue(args, '--out');
  const repoName = getFlagValue(args, '--repo') ?? process.env['GITHUB_REPOSITORY'];
  const commitSha = getFlagValue(args, '--commit') ?? process.env['GITHUB_SHA'];
  const shouldUpload = args.includes('--upload');
  const apiUrl =
    getFlagValue(args, '--url') ??
    process.env['PYSS_API_URL'] ??
    process.env['QUANTUMTRUST_API_URL'] ??
    'https://pyss.site';
  const apiToken =
    getFlagValue(args, '--token') ??
    process.env['PYSS_API_KEY'] ??
    process.env['QUANTUMTRUST_API_KEY'] ??
    '';

  const summary = scanRepository(targetDir, { repoName, commitSha });

  console.log(`\nPyss Local PQC Scan — ${summary.repoName}`);
  console.log(`  Files scanned:            ${summary.scannedFiles}`);
  console.log(`  Quantum-vulnerable algos: ${summary.quantumVulnerableCount}`);
  console.log(`  Quantum-safe algos:       ${summary.quantumSafeCount}`);
  console.log(`  Schema/config lint warns: ${summary.schemaLintCount}`);

  if (summary.schemaLintFindings.length > 0) {
    console.log('\nSchema & Config Bloat Findings:');
    for (const f of summary.schemaLintFindings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} — ${f.title}`);
    }
  }

  if (outPath) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- explicit CLI --out path
    writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
    console.log(`\nWrote sanitized CBOM report to ${outPath}`);
  }

  if (shouldUpload) {
    if (!apiToken) {
      console.error('Error: --upload requires --token or PYSS_API_KEY.');
      process.exit(1);
    }
    const result = await uploadScanSummary(summary, apiUrl, apiToken);
    if (!result.ok) {
      console.error(`Upload failed: ${result.message}`);
      process.exit(1);
    }
    console.log(`\n${result.message}`);
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile)) {
  runCli().catch((err: unknown) => {
    console.error('CLI error:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
