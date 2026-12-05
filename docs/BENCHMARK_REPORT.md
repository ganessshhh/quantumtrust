# State of Post-Quantum Cryptography Readiness (2026 Benchmark)

> **Empirical live-probe study of 205 public B2B SaaS, Fintech, Cloud, Identity, India BFSI, and AI domains**  
> **Scanned:** Sat, 05 Dec 2026 11:42:49 GMT · **Runtime:** Node v24.22.0 / OpenSSL 3.5.8 · **Probe:** Native `X25519MLKEM768` vs classical `X25519` baseline

---

## Executive Summary

- **85.6% (173 / 202)** of reachable enterprise endpoints currently negotiate **hybrid Post-Quantum TLS 1.3 (`X25519MLKEM768`)**.
- **14.4% (29 / 202)** remain **classical-only**, leaving TLS traffic exposed to **Harvest-Now-Decrypt-Later (HNDL)** interception.
- **The "Cloudflare Illusion" (Edge-Dependent PQC):** **76.3% (132 / 173)** of all hybrid ML-KEM endpoints get post-quantum TLS *solely through a CDN/edge provider* (Cloudflare, Google GFE, AWS CloudFront, Fastly, etc.) rather than direct origin termination. Only **41** direct-origin endpoints negotiated ML-KEM.
- **Breakage & Bloat Signals:**
  - **2** endpoints exhibited **high middlebox / ClientHello fragmentation risk** (classical TLS succeeded, while offering a ~1.2 KB ML-KEM ClientHello timed out or reset).
  - **11** endpoints publicly exposed OIDC/JWKS signing keys vulnerable to **ML-DSA-65 JWT bloat** (~4.8 KB vs. 4 KB browser cookie & 8 KB Nginx/ALB header limits).
  - Average PQC readiness score across reachable domains: **89.5/100** (TLS 1.3 adoption: **96.5%**, HSTS enabled at root: **69.8%**).

---

## Sector-by-Sector PQC Readiness

| Sector | Reachable | Hybrid ML-KEM (`X25519MLKEM768`) | Avg Score | Root HSTS | High Frag Risk |
| :--- | :---: | :---: | :---: | :---: | :---: |
| AI Platforms | 25 / 25 | **100%** (25) | 96.2/100 | 80% | 0 |
| B2B SaaS | 45 / 45 | **86.7%** (39) | 89.3/100 | 71.1% | 1 |
| Identity & Security | 25 / 25 | **84%** (21) | 89.4/100 | 80% | 1 |
| Global Fintech & Payments | 35 / 35 | **82.9%** (29) | 88.7/100 | 65.7% | 0 |
| Cloud & DevTools | 40 / 40 | **82.5%** (33) | 88.1/100 | 72.5% | 0 |
| India BFSI & Fintech | 32 / 35 | **81.3%** (26) | 86.9/100 | 53.1% | 0 |

---

## Edge Provider Breakdown ("Who Actually Terminates PQC?")

| Edge / CDN Provider | Reachable Domains | Hybrid ML-KEM Enabled | Share of All ML-KEM Domains |
| :--- | :---: | :---: | :---: |
| Cloudflare | 60 | 60 (100%) | 34.7% |
| Direct / Unidentified Origin | 67 | 41 (61.2%) | 23.7% |
| AWS CloudFront | 39 | 38 (97.4%) | 22% |
| Vercel Edge | 23 | 22 (95.7%) | 12.7% |
| Fastly | 6 | 5 (83.3%) | 2.9% |
| Akamai | 5 | 5 (100%) | 2.9% |
| Azure Front Door | 1 | 1 (100%) | 0.6% |
| Google Cloud / GFE | 1 | 1 (100%) | 0.6% |

---

## Grade Distribution (202 Reachable Domains)

| Grade | Count | Share |
| :---: | :---: | :---: |
| **A+** | 121 | 59.9% |
| **A** | 50 | 24.8% |
| **B** | 2 | 1% |
| **C** | 10 | 5% |
| **D** | 13 | 6.4% |
| **F** | 6 | 3% |

---

## Notable Classical-Only Endpoints (Sample of Exposed Targets)

| Domain | Organization | Sector | Grade (Score) | Negotiated Group | Edge / Origin |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `github.com` | GitHub | Cloud & DevTools | C (62) | X25519 | Direct origin |
| `stripe.com` | Stripe | Global Fintech & Payments | C (62) | X25519 | Direct origin |
| `bankofbaroda.in` | Bank of Baroda | India BFSI & Fintech | C (60) | X25519 | Direct origin |
| `federalbank.co.in` | Federal Bank | India BFSI & Fintech | C (60) | X25519 | Direct origin |
| `jpmorganchase.com` | JPMorgan Chase | Global Fintech & Payments | C (60) | X25519 | Direct origin |
| `pagerduty.com` | PagerDuty | Cloud & DevTools | C (60) | prime256v1 | Direct origin |
| `pnbindia.in` | Punjab National Bank | India BFSI & Fintech | C (60) | X25519 | Direct origin |
| `sendgrid.com` | SendGrid | Cloud & DevTools | C (60) | X25519 | AWS CloudFront |
| `zscaler.com` | Zscaler | Identity & Security | C (60) | X25519 | Direct origin |
| `slack.com` | Slack | B2B SaaS | C (56) | X25519 | Direct origin |
| `fly.io` | Fly.io | Cloud & DevTools | D (54) | X25519 | Direct origin |
| `bill.com` | BILL | Global Fintech & Payments | D (52) | X25519 | Direct origin |
| `browserstack.com` | BrowserStack | B2B SaaS | D (52) | X25519 | Direct origin |
| `cashfree.com` | Cashfree Payments | India BFSI & Fintech | D (52) | X25519 | Direct origin |
| `icicibank.com` | ICICI Bank | India BFSI & Fintech | D (52) | X25519 | Direct origin |
| `mongodb.com` | MongoDB | Cloud & DevTools | D (52) | X25519 | Direct origin |
| `onelogin.com` | OneLogin | Identity & Security | D (52) | X25519 | Direct origin |
| `rapyd.net` | Rapyd | Global Fintech & Payments | D (52) | X25519 | Direct origin |
| `sbi.co.in` | State Bank of India | India BFSI & Fintech | D (52) | X25519 | Direct origin |
| `schwab.com` | Charles Schwab | Global Fintech & Payments | D (52) | X25519 | Direct origin |

---

## Public OIDC / JWKS Endpoints Flagged for ML-DSA JWT Bloat

- **CircleCI** (`circleci.com`, Cloud & DevTools): exposes `OIDC discovery` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **monday.com** (`monday.com`, B2B SaaS): exposes `OIDC discovery` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Calendly** (`calendly.com`, B2B SaaS): exposes `ES256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Perplexity** (`perplexity.ai`, AI Platforms): exposes `RS256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Google Accounts OIDC** (`accounts.google.com`, Identity & Security): exposes `RS256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Grafana Labs** (`grafana.com`, Cloud & DevTools): exposes `ES256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Hugging Face** (`huggingface.co`, AI Platforms): exposes `RS256 (inferred RSA)` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Vercel** (`vercel.com`, Cloud & DevTools): exposes `RS256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **GitLab** (`gitlab.com`, Cloud & DevTools): exposes `RS256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Zoom** (`zoom.us`, B2B SaaS): exposes `RS256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).
- **Slack** (`slack.com`, B2B SaaS): exposes `RS256` — migrating to ML-DSA-65 grows tokens to ~4.8 KB (exceeds 4 KB RFC 6265 cookie limit).

---

## Methodology & Ethics

- Every domain was probed once via QuantumTrust's SSRF-hardened `@quantumtrust/pqc-scanner` (Node 24 / OpenSSL 3.5.8) using strictly verified TLS handshakes (`rejectUnauthorized: true`) and read-only `HEAD /` + public `/.well-known/*` checks.
- No private infrastructure, authentication credentials, or source code were accessed.
- Run a live check on your own domain at **https://quantumtrust.vercel.app**.
