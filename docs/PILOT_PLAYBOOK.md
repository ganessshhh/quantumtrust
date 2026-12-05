# QuantumTrust — Sprint 3 Launch & Founding Pilot Playbook

This playbook turns your **2026 PQC Readiness Benchmark** (`docs/BENCHMARK_REPORT.md` + `/benchmark`) into your first **3–5 paying Founding Pilot customers** before building Sprint 4 dashboards or billing.

---

## 1. Distribution Angles (LinkedIn / Hacker News / X / Reddit)

Lead with **empirical proof**, never a generic product pitch:

1. **"The Cloudflare Illusion" Angle (Best for HN / DevOps / Security Engineers):**
   - Headline: *We probed 205 SaaS, Fintech & AI domains with OpenSSL 3.5 (`X25519MLKEM768`). Most "PQC-ready" companies don't realize it's only Cloudflare.*
   - Highlight the exact `edgeDependentMlkemPct` vs `directOriginMlkemCount` stat from `docs/BENCHMARK_REPORT.md`.
   - Link directly to `https://quantumtrust.vercel.app/benchmark` so readers check their own company live.
2. **"India BFSI vs. RBI Q-SAFE 2027" Angle (Best for LinkedIn / Indian Fintech CTOs):**
   - Highlight how Indian banks & fintechs compare against global fintech and AI platforms in `docs/BENCHMARK_REPORT.md`.
   - Offer 5 free Founding Pilot deep-dives or discounted \$199–\$299 Audit Packs for Indian fintech/SaaS CTOs prepping for enterprise/bank security reviews.
3. **"ML-DSA JWT 4 KB Cookie Wall" Angle (Best for Auth / Backend Engineers):**
   - Show the real public OIDC/JWKS domains flagged in the benchmark where switching from `RS256` to `ML-DSA-65` pushes tokens to ~4.8 KB — silently breaking RFC 6265 browser cookies and pushing default 8 KB Nginx/ALB buffers toward HTTP 431 errors.

---

## 2. Warm/Cold Outreach Template (Target: Classical-Only Companies in Your Benchmark)

Use this for CTOs / Heads of Security / Staff Infra Engineers at 15–300 person B2B SaaS or Fintech teams that scored **C / D / F** in `/benchmark`:

> **Subject:** Quick PQC check on `[domain]` (2026 benchmark finding)
>
> Hi `[First Name]`,
>
> We just ran an OpenSSL 3.5 (`X25519MLKEM768`) benchmark across 205 public SaaS, Fintech, and AI endpoints. `[domain]` came back as **Grade `[Grade]` (`[Score]/100`)** — TLS 1.3 is active, but key exchange is still classical `X25519` (exposed to Harvest-Now-Decrypt-Later).
>
> Here’s the live permalink report (no signup needed): `[https://quantumtrust.vercel.app/report/...]`
>
> If enterprise prospects or regulators (NIST IR 8547 / EU NIS2 / RBI Q-SAFE) are starting to ask about your PQC roadmap, we’re running a small **Founding Pilot** (\$249 one-time) where we deliver a multi-subdomain PQC scan, ML-DSA JWT/header/DB bloat audit, and a pre-filled enterprise RFP evidence pack in 48 hours — zero source code uploaded.
>
> Worth a quick 10-minute look?
>
> — Ganesh

---

## 3. 90-Minute Founding Pilot Delivery Checklist (When a Lead Hits Your Gmail)

When a lead submits **Request Audit Pack** on `/report/[id]` and Resend alerts your inbox:

1. **Reply within 4 hours** (hit Reply directly — `Reply-To` is pre-set to their work email):
   - Ask for: (a) list of 3–10 public hostnames (`api.`, `app.`, `auth.`, `webhooks.`), (b) target framework (`NIST IR 8547` / `EU NIS2/DORA` / `India RBI Q-SAFE`), and (c) optional copy of their customer's PQC RFP questions.
2. **Run multi-endpoint scans (15 min):**
   - Scan every customer hostname on `https://quantumtrust.vercel.app` and collect permalink URLs + raw JSON telemetry.
3. **Audit breakage & origin blind spots (30 min):**
   - Flag whether PQC is edge-only (Cloudflare/CloudFront) vs. origin-verified.
   - Check OIDC/JWKS algorithms, JWT cookie storage, Nginx `large_client_header_buffers`, and DB column sizes storing tokens/keys/certs.
4. **Package the deliverable (45 min):**
   - **Executive 1-page PDF/Markdown Summary** (grade table across all endpoints + prioritized 30/60/90-day roadmap).
   - **Starter CycloneDX 1.6 CBOM JSON** documenting their verified TLS/certificate/JWKS crypto inventory.
   - **Pre-filled RFP Security Questionnaire Answers** tailored to their exact stack and framework.
5. **Validate Sprint 4 demand:**
   - After delivering, ask: *"Would you pay \$39–\$79/mo to keep this continuously monitored via a GitHub Action + a live hosted Trust Page you can link in every RFP?"*
   - Once 3–5 buyers say yes → build Sprint 4 (`packages/cli` + `/dashboard` + `/trust/[slug]` + Stripe)!
