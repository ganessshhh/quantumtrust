# QuantumTrust — Post-Quantum Cryptography (PQC) Readiness & Verification SaaS

> Pass enterprise Post-Quantum Security Reviews in minutes, not months.

## Overview
QuantumTrust helps B2B SaaS and fintech teams (15–300 employees) verify live Post-Quantum Cryptography readiness, catch real-world PQC breakages (TLS `X25519MLKEM768` fragmentation, ML-DSA JWT/cookie/header bloat, DB `VARCHAR` truncation), and generate audit-ready CycloneDX CBOMs & RFP Evidence Packs mapped to **NIST IR 8547**, **EU NIS2/DORA**, and **India CERT-In / RBI Q-SAFE**.

## Workspace Structure
* `apps/web` — Next.js App Router frontend, shareable scan reports, and SaaS dashboard.
* `apps/prober` — Standalone Node.js 24 (`OpenSSL 3.5+`) Docker worker for guaranteed hybrid PQC TLS probing.
* `packages/pqc-scanner` — Core TypeScript probing, breakage-risk analysis, and regulatory scoring engine.
* `packages/cli` — *(Phase 2)* Open-source CLI & GitHub Action for customer-side CBOM & schema linting.
* `supabase/schema.sql` — Database schema and Row-Level Security policies.
* `docs/ARCHITECTURE.md` — Full system architecture, security guardrails, and sprint plan.

## Prerequisites
* **Node.js 24 LTS** (bundles OpenSSL 3.5+ with native `X25519MLKEM768` support)
* **Docker** (optional, for running the isolated production prober container)

## Quickstart
```bash
npm install
npm run hooks:install   # enables local pre-commit secret + lint + typecheck hook
npm run check           # runs security:check, lint, typecheck, tests, and build
npm run dev             # starts QuantumTrust on http://localhost:3000
```

## Security & CI/CD Guardrails
* Automated GitHub Actions workflow (`.github/workflows/ci.yml`) gates PRs and pushes to `main` on OpenSSL 3.5+ verification, static secret/unsafe-sink scanning, `npm audit --audit-level=high`, ESLint + `eslint-plugin-security` (`--max-warnings=0`), strict TypeScript checks, SSRF/security tests, and a full production build.
* See `SECURITY.md` for full SSRF, DNS-rebinding, rate-limiting, and HTTP security header details.

## Current Status
* [x] Research & market positioning finalized
* [x] Workspace created & system architecture locked (`docs/ARCHITECTURE.md`)
* [x] CI/CD security pipeline & pre-commit guardrails configured (`.github/workflows/ci.yml`)
* [x] Sprint 1: Build `packages/pqc-scanner` + `apps/web` (Free Instant PQC Endpoint Checker)
* [x] Sprint 2: Supabase persistence + `/api/leads` Audit Pack flow + Dockerized `apps/prober` + Vercel production deploy + Resend founder alerts
* [x] Sprint 3: 205-domain empirical benchmark study (`/benchmark`, `docs/BENCHMARK_REPORT.md`) + Founding Pilot outreach & delivery kit (`docs/PILOT_PLAYBOOK.md`)
* [x] Sprint 4: Full SaaS platform — `packages/cli` CycloneDX 1.6 CBOM & PQC schema linter, Supabase Auth `/dashboard`, hosted `/trust/[slug]` Trust Pages, and 1-click RFP Pack exports (`/api/exports/rfp-pack`)
