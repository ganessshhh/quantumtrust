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

## Current Status
* [x] Research & market positioning finalized
* [x] Workspace created & system architecture locked (`docs/ARCHITECTURE.md`)
* [ ] Sprint 1: Build `packages/pqc-scanner` + `apps/web` (Free Instant PQC Endpoint Checker)
* [ ] Sprint 2: Connect Supabase + deploy live (`apps/web` + `apps/prober`)
* [ ] Sprint 3: Validation sprint & first paying RFP/CBOM pilots
* [ ] Sprint 4: Full SaaS dashboard, GitHub Action (`packages/cli`), and Hosted Trust Pages
