#!/usr/bin/env node
/**
 * QuantumTrust Sprint 3 — Empirical PQC Readiness Batch Benchmark Runner
 * Scans curated public SaaS, Fintech, Cloud, Security, India BFSI, and AI domains
 * with polite concurrency using @quantumtrust/pqc-scanner (Node 24 / OpenSSL 3.5+).
 *
 * Outputs:
 *   1. apps/web/src/data/benchmark-2026.json  (structured dataset for /benchmark UI)
 *   2. docs/BENCHMARK_REPORT.md               (publication-ready Markdown report)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { scanDomain } from '../packages/pqc-scanner/dist/index.js';

const ROOT = process.cwd();
const DOMAINS_PATH = path.join(ROOT, 'scripts', 'benchmark-domains.json');
const OUT_JSON_PATH = path.join(ROOT, 'apps', 'web', 'src', 'data', 'benchmark-2026.json');
const OUT_MD_PATH = path.join(ROOT, 'docs', 'BENCHMARK_REPORT.md');

function parseArgInt(flag, fallback) {
  const arg = process.argv.find((a) => a.startsWith(`${flag}=`));
  if (!arg) return fallback;
  const val = Number.parseInt(arg.slice(flag.length + 1), 10);
  return Number.isFinite(val) && val > 0 ? val : fallback;
}

const CONCURRENCY = Math.min(parseArgInt('--concurrency', 8), 12);
const LIMIT = parseArgInt('--limit', 1000);
const TIMEOUT_MS = parseArgInt('--timeout', 6500);

function pct(count, total) {
  if (total === 0) return 0;
  return Math.round((count / total) * 1000) / 10;
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => next())
  );
  return results;
}

function buildMarkdownReport(dataset) {
  const { meta, summary, sectors, edgeBreakdown, gradeDistribution, results } = dataset;

  const sectorRows = sectors
    .map(
      (s) =>
        `| ${s.sector} | ${s.reachable} / ${s.total} | **${s.mlkemPct}%** (${s.mlkemCount}) | ${s.avgScore}/100 | ${s.hstsPct}% | ${s.fragmentationHighCount} |`
    )
    .join('\n');

  const edgeRows = edgeBreakdown
    .map(
      (e) =>
        `| ${e.provider} | ${e.total} | ${e.mlkemCount} (${e.mlkemPct}%) | ${e.shareOfAllMlkemPct}% |`
    )
    .join('\n');

  const topClassical = results
    .filter((r) => r.reachable && !r.supportsHybridMlKem)
    .slice(0, 20)
    .map(
      (r) =>
        `| \`${r.domain}\` | ${r.name} | ${r.sector} | ${r.grade} (${r.score}) | ${r.negotiatedGroup ?? 'Classical'} | ${r.edgeProvider ?? 'Direct origin'} |`
    )
    .join('\n');

  const oidcExposed = results
    .filter((r) => r.oidcDiscovered || r.jwksAlgorithms.length > 0)
    .map(
      (r) =>
        `- **${r.name}** (\`${r.domain}\`, ${r.sector}): exposes \`${r.jwksAlgorithms.join(', ') || 'OIDC discovery'}\` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).`
    )
    .join('\n');

  return `# State of Post-Quantum Cryptography Readiness (2026 Benchmark)

> **Empirical live-probe study of ${meta.totalDomains} public B2B SaaS, Fintech, Cloud, Identity, India BFSI, and AI domains**  
> **Scanned:** ${new Date(meta.generatedAt).toUTCString()} · **Runtime:** Node ${meta.nodeVersion} / OpenSSL ${meta.opensslVersion} · **Probe:** Native \`X25519MLKEM768\` vs classical \`X25519\` baseline

---

## Executive Summary

- **${summary.mlkemAdoptionPct}% (${summary.mlkemCount} / ${summary.reachableCount})** of reachable enterprise endpoints currently negotiate **hybrid Post-Quantum TLS 1.3 (\`X25519MLKEM768\`)**.
- **${summary.classicalOnlyPct}% (${summary.classicalOnlyCount} / ${summary.reachableCount})** remain **classical-only**, leaving TLS traffic exposed to **Harvest-Now-Decrypt-Later (HNDL)** interception.
- **The "Cloudflare Illusion" (Edge-Dependent PQC):** **${summary.edgeDependentMlkemPct}% (${summary.edgeDependentMlkemCount} / ${summary.mlkemCount})** of all hybrid ML-KEM endpoints get post-quantum TLS *solely through a CDN/edge provider* (Cloudflare, Google GFE, AWS CloudFront, Fastly, etc.) rather than direct origin termination. Only **${summary.directOriginMlkemCount}** direct-origin endpoints negotiated ML-KEM.
- **Breakage & Bloat Signals:**
  - **${summary.fragmentationHighCount}** endpoints exhibited **high middlebox / ClientHello fragmentation risk** (classical TLS succeeded, while offering a ~1.2 KB ML-KEM ClientHello timed out or reset).
  - **${summary.oidcExposedCount}** endpoints publicly exposed OIDC/JWKS signing keys vulnerable to **ML-DSA-65 JWT bloat** (~4.8 KB vs. 4 KB browser cookie & 8 KB Nginx/ALB header limits).
  - Average PQC readiness score across reachable domains: **${summary.avgScore}/100** (TLS 1.3 adoption: **${summary.tls13Pct}%**, HSTS enabled at root: **${summary.hstsPct}%**).

---

## Sector-by-Sector PQC Readiness

| Sector | Reachable | Hybrid ML-KEM (\`X25519MLKEM768\`) | Avg Score | Root HSTS | High Frag Risk |
| :--- | :---: | :---: | :---: | :---: | :---: |
${sectorRows}

---

## Edge Provider Breakdown ("Who Actually Terminates PQC?")

| Edge / CDN Provider | Reachable Domains | Hybrid ML-KEM Enabled | Share of All ML-KEM Domains |
| :--- | :---: | :---: | :---: |
${edgeRows}

---

## Grade Distribution (${summary.reachableCount} Reachable Domains)

| Grade | Count | Share |
| :---: | :---: | :---: |
${gradeDistribution.map((g) => `| **${g.grade}** | ${g.count} | ${g.pct}% |`).join('\n')}

---

## Notable Classical-Only Endpoints (Sample of Exposed Targets)

| Domain | Organization | Sector | Grade (Score) | Negotiated Group | Edge / Origin |
| :--- | :--- | :--- | :---: | :--- | :--- |
${topClassical || '| — | None | — | — | — | — |'}

---

## Public OIDC / JWKS Endpoints Flagged for ML-DSA JWT Bloat

${oidcExposed || '_No public root OIDC/JWKS endpoints discovered in this sample._'}

---

## Methodology & Ethics

- Every domain was probed once via QuantumTrust's SSRF-hardened \`@quantumtrust/pqc-scanner\` (Node 24 / OpenSSL ${meta.opensslVersion}) using strictly verified TLS handshakes (\`rejectUnauthorized: true\`) and read-only \`HEAD /\` + public \`/.well-known/*\` checks.
- No private infrastructure, authentication credentials, or source code were accessed.
- Run a live check on your own domain at **https://quantumtrust.vercel.app**.
`;
}

async function main() {
  const rawList = JSON.parse(readFileSync(DOMAINS_PATH, 'utf8'));
  // Deduplicate by lowercase domain
  const seen = new Set();
  const targets = [];
  for (const entry of rawList) {
    const key = entry.domain.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      targets.push({ ...entry, domain: key });
    }
  }

  const slice = targets.slice(0, LIMIT);
  console.log(
    `[QuantumTrust Benchmark] Scanning ${slice.length} public domains (concurrency=${CONCURRENCY}, OpenSSL=${process.versions.openssl})...`
  );

  let completed = 0;
  const startedAt = Date.now();

  const results = await runPool(slice, CONCURRENCY, async (item) => {
    try {
      const report = await scanDomain(item.domain, { timeoutMs: TIMEOUT_MS });
      completed += 1;
      if (completed % 20 === 0 || completed === slice.length) {
        const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
        console.log(
          `  Progress: ${completed}/${slice.length} (${elapsedSec}s) — latest: ${item.domain} -> ${report.grade} (${report.score}) [${report.tls.negotiatedGroup ?? 'unreachable'}]`
        );
      }

      return {
        domain: report.domain,
        name: item.name,
        sector: item.sector,
        reachable: report.tls.reachable,
        score: report.score,
        grade: report.grade,
        protocol: report.tls.protocol ?? null,
        supportsHybridMlKem: report.tls.supportsHybridMlKem,
        negotiatedGroup: report.tls.negotiatedGroup ?? null,
        hybridHandshakeMs: report.tls.hybridHandshakeMs ?? null,
        classicalHandshakeMs: report.tls.classicalHandshakeMs ?? null,
        fragmentationRisk: report.tls.fragmentationRisk,
        leafAlgorithm: report.tls.certificateChain[0]?.algorithm ?? null,
        totalCertChainBytes: report.tls.totalCertChainBytes,
        edgeProvider: report.authEdge.edgeProvider,
        hstsEnabled: report.authEdge.hstsEnabled,
        httpStatus: report.authEdge.httpStatus ?? null,
        oidcDiscovered: report.authEdge.oidcDiscovered,
        jwksAlgorithms: report.authEdge.jwksAlgorithms,
        cookie4KbRisk: report.authEdge.cookie4KbRisk,
        error: report.tls.error ?? null,
      };
    } catch (err) {
      completed += 1;
      return {
        domain: item.domain,
        name: item.name,
        sector: item.sector,
        reachable: false,
        score: 0,
        grade: 'F',
        protocol: null,
        supportsHybridMlKem: false,
        negotiatedGroup: null,
        hybridHandshakeMs: null,
        classicalHandshakeMs: null,
        fragmentationRisk: 'unknown',
        leafAlgorithm: null,
        totalCertChainBytes: 0,
        edgeProvider: null,
        hstsEnabled: false,
        httpStatus: null,
        oidcDiscovered: false,
        jwksAlgorithms: [],
        cookie4KbRisk: 'unknown',
        error: err instanceof Error ? err.message : 'Scan failed',
      };
    }
  });

  // Aggregate summary statistics
  const reachable = results.filter((r) => r.reachable);
  const mlkem = reachable.filter((r) => r.supportsHybridMlKem);
  const classicalOnly = reachable.filter((r) => !r.supportsHybridMlKem);
  const edgeDependentMlkem = mlkem.filter((r) => Boolean(r.edgeProvider));
  const directOriginMlkem = mlkem.filter((r) => !r.edgeProvider);
  const tls13 = reachable.filter((r) => r.protocol === 'TLSv1.3');
  const hsts = reachable.filter((r) => r.hstsEnabled);
  const fragHigh = reachable.filter((r) => r.fragmentationRisk === 'high');
  const oidcExposed = reachable.filter(
    (r) => r.oidcDiscovered || r.jwksAlgorithms.length > 0
  );

  const avgScore =
    reachable.length > 0
      ? Math.round(
          (reachable.reduce((acc, r) => acc + r.score, 0) / reachable.length) * 10
        ) / 10
      : 0;

  // Sector breakdown
  const sectorNames = Array.from(new Set(results.map((r) => r.sector)));
  const sectors = sectorNames
    .map((sector) => {
      const group = results.filter((r) => r.sector === sector);
      const groupReachable = group.filter((r) => r.reachable);
      const groupMlkem = groupReachable.filter((r) => r.supportsHybridMlKem);
      const groupHsts = groupReachable.filter((r) => r.hstsEnabled);
      const groupFragHigh = groupReachable.filter((r) => r.fragmentationRisk === 'high');
      const groupAvg =
        groupReachable.length > 0
          ? Math.round(
              (groupReachable.reduce((acc, r) => acc + r.score, 0) /
                groupReachable.length) *
                10
            ) / 10
          : 0;

      return {
        sector,
        total: group.length,
        reachable: groupReachable.length,
        mlkemCount: groupMlkem.length,
        mlkemPct: pct(groupMlkem.length, groupReachable.length),
        avgScore: groupAvg,
        hstsPct: pct(groupHsts.length, groupReachable.length),
        fragmentationHighCount: groupFragHigh.length,
      };
    })
    .sort((a, b) => b.mlkemPct - a.mlkemPct);

  // Edge provider breakdown
  const providerCounts = new Map();
  for (const r of reachable) {
    const key = r.edgeProvider ?? 'Direct / Unidentified Origin';
    const current = providerCounts.get(key) ?? { provider: key, total: 0, mlkemCount: 0 };
    current.total += 1;
    if (r.supportsHybridMlKem) current.mlkemCount += 1;
    providerCounts.set(key, current);
  }
  const edgeBreakdown = Array.from(providerCounts.values())
    .map((entry) => ({
      ...entry,
      mlkemPct: pct(entry.mlkemCount, entry.total),
      shareOfAllMlkemPct: pct(entry.mlkemCount, mlkem.length),
    }))
    .sort((a, b) => b.mlkemCount - a.mlkemCount || b.total - a.total);

  // Grade distribution
  const grades = ['A+', 'A', 'B', 'C', 'D', 'F'];
  const gradeDistribution = grades.map((grade) => {
    const count = reachable.filter((r) => r.grade === grade).length;
    return { grade, count, pct: pct(count, reachable.length) };
  });

  // Sort leaderboard: reachable first, then score desc, then domain asc
  const sortedResults = [...results].sort((a, b) => {
    if (a.reachable !== b.reachable) return a.reachable ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return a.domain.localeCompare(b.domain);
  });

  const dataset = {
    meta: {
      title: 'State of Post-Quantum Cryptography Readiness (2026)',
      generatedAt: new Date().toISOString(),
      nodeVersion: process.version,
      opensslVersion: process.versions.openssl,
      totalDomains: slice.length,
      durationSeconds: Math.round((Date.now() - startedAt) / 1000),
    },
    summary: {
      totalDomains: slice.length,
      reachableCount: reachable.length,
      unreachableCount: slice.length - reachable.length,
      mlkemCount: mlkem.length,
      mlkemAdoptionPct: pct(mlkem.length, reachable.length),
      classicalOnlyCount: classicalOnly.length,
      classicalOnlyPct: pct(classicalOnly.length, reachable.length),
      edgeDependentMlkemCount: edgeDependentMlkem.length,
      edgeDependentMlkemPct: pct(edgeDependentMlkem.length, mlkem.length),
      directOriginMlkemCount: directOriginMlkem.length,
      tls13Count: tls13.length,
      tls13Pct: pct(tls13.length, reachable.length),
      hstsCount: hsts.length,
      hstsPct: pct(hsts.length, reachable.length),
      fragmentationHighCount: fragHigh.length,
      oidcExposedCount: oidcExposed.length,
      avgScore,
    },
    sectors,
    edgeBreakdown,
    gradeDistribution,
    results: sortedResults,
  };

  mkdirSync(path.dirname(OUT_JSON_PATH), { recursive: true });
  writeFileSync(OUT_JSON_PATH, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');

  const markdown = buildMarkdownReport(dataset);
  writeFileSync(OUT_MD_PATH, markdown, 'utf8');

  console.log('\n[QuantumTrust Benchmark Complete]');
  console.log(`  Scanned:       ${dataset.summary.totalDomains} domains (${dataset.summary.reachableCount} reachable)`);
  console.log(`  Hybrid ML-KEM: ${dataset.summary.mlkemCount}/${dataset.summary.reachableCount} (${dataset.summary.mlkemAdoptionPct}%)`);
  console.log(`  Edge-Dependent:${dataset.summary.edgeDependentMlkemCount}/${dataset.summary.mlkemCount} (${dataset.summary.edgeDependentMlkemPct}%)`);
  console.log(`  High Frag Risk:${dataset.summary.fragmentationHighCount}`);
  console.log(`  Avg Score:     ${dataset.summary.avgScore}/100`);
  console.log(`  Wrote JSON:    ${OUT_JSON_PATH}`);
  console.log(`  Wrote Report:  ${OUT_MD_PATH}`);
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
