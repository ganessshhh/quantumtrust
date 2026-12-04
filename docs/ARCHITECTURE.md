# QuantumTrust — System Architecture Blueprint

**Version:** 1.0 (MVP & Phase 2 Blueprint)  
**Target Stack:** TypeScript Monorepo · Node.js 24 LTS (OpenSSL 3.5+ native) · Next.js (App Router) · Tailwind CSS · Supabase (Postgres + Auth) · Docker

---

## 1. Architectural Philosophy (Built for Solo Vibe-Coding & Zero Liability)

This product is a **B2B SaaS for Post-Quantum Cryptography (PQC) Readiness, Breakage Testing, and Procurement Evidence**. Because it is built and operated by a solo founder with AI-assisted development, the architecture enforces three strict rules:

1. **One Language Everywhere (TypeScript on Node.js 24 LTS):**  
   Node.js 24 bundles **OpenSSL 3.5+**, which includes native support for NIST-standardized **ML-KEM** (`X25519MLKEM768` hybrid TLS 1.3), **ML-DSA**, and **SLH-DSA**. We do *not* need Go, C, or Python microservices on Day 1—everything from the web UI to the live PQC TLS prober runs in clean TypeScript.
2. **Zero Custom Cryptography:**  
   We never write cryptographic primitives. We only invoke audited system libraries (`node:tls` / OpenSSL 3.5+) and wrap Linux Foundation PQCA open-source standards (`CycloneDX 1.6 CBOM` / `CBOMkit`).
3. **Zero Customer Source Code Stored ("Code Never Leaves GitHub"):**  
   To eliminate security liability and avoid needing a Day-1 SOC 2 audit, our SaaS never clones or stores private customer repositories. In Phase 2, customers run our open-source **GitHub Action / CLI** inside their own CI pipeline; only the resulting non-sensitive `cbom.json` and schema-lint summary are posted to our API.

---

## 2. High-Level System Diagram

```mermaid
flowchart TB
    User["CTO / DevOps / Enterprise Buyer"] --> Web["apps/web\nNext.js App Router + Tailwind\n(Vercel)"]
    
    Web --> DB["Supabase\nPostgres + Auth + RLS"]
    Web --> Engine["packages/pqc-scanner\nShared TypeScript Engine"]
    
    subgraph LocalOrDocker ["Probing Execution (Local in Dev / Fly.io Docker in Prod)"]
        Engine --> TLS["1. Live TLS Prober\n(Node 24 / OpenSSL 3.5)\nX25519MLKEM768 + Cert Chain"]
        Engine --> Auth["2. Auth & Edge Inspector\nOIDC/JWKS + CDN Headers +\nML-DSA Cookie/Header Size Check"]
        Engine --> Score["3. Deterministic Scorer\nA+ to F Grade +\nNIST / EU NIS2 / India RBI Mapping"]
    end

    subgraph CustomerCI ["Phase 2: Customer's Own GitHub Actions"]
        Action["packages/cli\nGitHub Action"] --> CBOM["Wrapped CBOMkit /\nCycloneDX 1.6 + Noise Filter"]
        Action --> Lint["SQL / Prisma / Nginx\nPQC Size-Bloat Linter"]
        CBOM -->|"Sends cbom.json ONLY\n(No source code)"| Web
        Lint -->|"Sends lint summary ONLY"| Web
    end

    Web --> Outputs["Deliverables\n- Public Shareable Scan Report\n- Hosted PQC Trust Page\n- CycloneDX CBOM + PDF/CSV RFP Pack"]
```

---

## 3. Monorepo Workspace Layout

```text
quantumtrust/
├── apps/
│   ├── web/                    # Next.js 15+ (App Router) SaaS & Free PQC Checker UI
│   └── prober/                 # Lightweight Node 24 Docker API for multi-region TLS probing
├── packages/
│   ├── pqc-scanner/            # Core shared engine: TLS probe, OIDC/JWKS probe, scoring, reg mapping
│   └── cli/                    # (Phase 2) CLI & GitHub Action for local CBOM + schema linting
├── supabase/
│   └── schema.sql              # Postgres tables, indexes, and Row-Level Security (RLS) policies
├── docs/
│   └── ARCHITECTURE.md         # This architecture blueprint
├── package.json                # Root npm workspaces configuration
└── README.md                   # Quickstart & phase roadmap
```

---

## 4. Module-by-Module Technical Design

### Module 1: `packages/pqc-scanner` (Phase 1 — Build First)
The core TypeScript library that powers both the free web checker and the future CLI.

1. **Input Sanitization & SSRF Protection (`validate-target.ts`):**
   * Accepts a hostname/URL (e.g., `api.example.com`).
   * **Mandatory Security Guardrail:** Resolves DNS first and **blocks all private/loopback/link-local/metadata IP ranges** (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.169.254`, `::1`, `fc00::/7`) so attackers cannot abuse the scanner for SSRF.
2. **Live TLS & Hybrid PQC Prober (`tls-probe.ts`):**
   * Performs two controlled TLS 1.3 handshakes via Node 24's `node:tls` (OpenSSL 3.5+):
     * **Probe A (Hybrid PQC):** Forces `ecdhCurve: 'X25519MLKEM768'` (and fallback probe with `'X25519MLKEM768:X25519'`). Captures negotiated protocol, cipher suite, `getEphemeralKeyInfo()`, handshake latency (ms), and timeout/reset behavior (signals middlebox/ClientHello fragmentation issues).
     * **Probe B (Classical Baseline):** Standard `X25519` handshake to compare latency delta and isolate PQC-specific drops.
   * **Certificate Chain Analysis:** Inspects full peer cert chain (`getPeerCertificate(true)`): leaf & intermediate key algorithms (RSA-2048, RSA-4096, ECDSA P-256, ML-DSA), total chain byte size (warns if approaching 15 KB PQC chain limits), issuer, and expiry.
3. **Edge, Auth & ML-DSA Bloat Inspector (`auth-probe.ts`):**
   * Detects CDN/Edge providers (`cf-ray`, `x-amz-cf-id`, `x-azure-ref`, `x-served-by`) so the report explains what the cloud edge already protects vs. what remains the customer's responsibility.
   * Probes public `/.well-known/openid-configuration` and `/.well-known/jwks.json` (when present) to flag classical JWT signing keys (`RS256`, `ES256`) and calculate projected **ML-DSA-65 JWT token size (~4.4 KB+)** against RFC 6265 (4 KB cookie wall) and Nginx/ALB (8 KB header limit).
4. **Deterministic Scoring & Regulatory Mapper (`scoring.ts`):**
   * Calculates a transparent **0–100 score and A+ to F grade** across 4 pillars: *Transport (Hybrid KEM)*, *Certificates*, *Auth/API Readiness*, and *Breakage Risk*.
   * Maps gaps cleanly against **NIST IR 8547** (US), **EU NIS2 / DORA / ANSSI 2027**, and **India DST NQM 2027 / CERT-In / RBI Q-SAFE**.

### Module 2: `apps/web` (Phase 1 → Phase 2)
* **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS.
* **Phase 1 Routes:**
  * `/` — Landing page with instant domain input (`Run Free PQC Check`) and clear positioning copy.
  * `/report/[id]` — Shareable, permalink PQC Readiness Report (with copy-link, embeddable SVG badge `/api/badge/[domain]`, technical breakdown, and CTA for the paid RFP/CBOM Pack).
  * `/api/scan` — Rate-limited scan endpoint (runs `pqc-scanner` directly in dev, or forwards to `apps/prober` in production).
  * `/api/leads` — Captures high-intent CTO/Security Lead requests for the \$999 RFP/CBOM Pack.
* **Phase 2 Routes (Unlocked after first 3–5 paying pilots):**
  * `/dashboard` — Authenticated workspace (Supabase Auth) for managing multiple domains, CBOM uploads, and continuous weekly scans.
  * `/trust/[slug]` — Hosted, branded **Live PQC Trust Page** companies link directly in enterprise RFPs.
  * `/api/exports/rfp-pack` — Generates downloadable CycloneDX 1.6 JSON, Pre-filled RFP Questionnaire CSV/Excel, and Executive PDF.

### Module 3: `apps/prober` (Production Hardening — Node 24 Docker Worker)
* Minimal HTTP server (150 lines of TypeScript) running inside `node:24-slim` Docker container.
* Guarantees **OpenSSL 3.5+** regardless of where the Next.js frontend is hosted (Vercel/Cloudflare).
* Deployable to 1–3 regions (US, EU, India/Mumbai) on Fly.io or Railway for ~\$5–\$15/month to detect region-specific CDN/middlebox behavior.

### Module 4: `packages/cli` (Phase 2 — Open-Source GitHub Action)
* Runs inside the customer's GitHub Actions (`npx @quantumtrust/cli scan`).
* Wraps CycloneDX CBOM detection + **Smart Noise Filter** (marks AES-256/SHA-256 safe) + **PQC Schema & Config Linter** (scans `.sql`, `schema.prisma`, `nginx.conf` for `VARCHAR` truncation and low header buffers).
* Uploads only the sanitized JSON report to `apps/web` using an API token.

---

## 5. Data Architecture (Supabase Postgres)

Core tables defined in `supabase/schema.sql`:
* `scans`: Stores every public/private domain scan (`id`, `domain`, `score`, `grade`, `tls_result` JSONB, `auth_result` JSONB, `reg_mapping` JSONB, `created_at`). Enables instant shareable URLs and empirical benchmark reports.
* `rfp_leads`: Captures inbound CTO/Security Lead requests from the free report page (`email`, `company`, `domain`, `target_framework`, `scan_id`).
* `organizations` & `org_domains` *(Phase 2)*: Multi-tenant SaaS accounts, Stripe/Lemon Squeezy subscription status, and monitored endpoints.
* `cbom_snapshots` *(Phase 2)*: Sanitized CycloneDX 1.6 JSON and schema-lint findings pushed from the customer's GitHub Action.
* `trust_pages` *(Phase 2)*: Public/gated PQC Trust Center config (`slug`, `custom_domain`, `is_public`, `access_code`).

---

## 6. Deployment & Cost Model

| Environment | Frontend (`apps/web`) | Prober (`apps/prober`) | Database | Monthly Cost |
| :--- | :--- | :--- | :--- | :--- |
| **Local Dev** | `localhost:3000` (Node 24.22) | Built-in (same Node 24 process) | Local JSON / Supabase Free | **\$0** |
| **Phase 1 Live (Validation)** | Vercel Hobby | 1× Fly.io / Railway `node:24-slim` container | Supabase Free | **\$5–\$10 / mo** |
| **Phase 2 Paid SaaS** | Vercel Pro | 2–3× Fly.io containers (US/EU/IN) | Supabase Pro | **~\$80–\$150 / mo** |

---

## 7. Phased Build Plan

* **Sprint 1 (Days 1–3): Working Local PQC Checker**  
  Build `packages/pqc-scanner` (SSRF-safe TLS `X25519MLKEM768` prober + cert chain + OIDC/JWKS + scoring) and `apps/web` (`/` + `/report/[id]` + `/api/scan`). Verify against real live domains (`cloudflare.com`, `google.com`, Indian banks, B2B SaaS sites).
* **Sprint 2 (Days 4–6): Production Polish & Launch Wedge**  
  Connect Supabase persistence, add embeddable SVG badges, rate limiting, lead-capture modal for the \$999 RFP Pack, Dockerize `apps/prober`, and deploy live.
* **Sprint 3 (Weeks 2–3): Benchmark Study & First Paying Pilots**  
  Run a batch scan script over 200+ public SaaS/Fintech domains to publish your viral launch report and close your first 3–5 concierge RFP/CBOM customers.
* **Sprint 4 (Weeks 4–6): Full SaaS Automation**  
  Ship `packages/cli` (GitHub Action + SQL/Nginx PQC linter), authenticated `/dashboard`, hosted `/trust/[slug]` pages, LLM-grounded RFP export generator, and Stripe/Lemon Squeezy checkout.
