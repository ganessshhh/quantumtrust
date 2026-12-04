# Security Policy

## Security Architecture & Guardrails

QuantumTrust is built around defense-in-depth controls designed to prevent scanner abuse, credential exposure, and client/server vulnerabilities:

1. **SSRF & DNS-Rebinding Protection (`packages/pqc-scanner`)**
   - Every scan target is strictly validated as a public hostname (no IP literals, no credentials in URLs, no internal TLDs like `.local` / `.internal`).
   - DNS is resolved up front (`dns.lookup(..., { all: true })`), and **every** returned IPv4/IPv6 address is checked against a strict blocklist covering loopback, RFC 1918 private networks, link-local / cloud metadata (`169.254.169.254`), CGNAT (`100.64.0.0/10`), multicast, reserved ranges, IPv6 ULA (`fc00::/7`), and IPv4-mapped IPv6 bypasses (`::ffff:127.0.0.1`).
   - Both TLS and HTTPS probes connect directly to the **validated resolved IP** while passing the hostname via TLS SNI (`servername`) and HTTP `Host` header, neutralizing TOCTOU DNS-rebinding attacks.
2. **Resource & DoS Bounding**
   - Strict per-socket timeouts on TLS and HTTP probes, capped response body sizes (256 KB max), zero automatic unsafe redirects, and circular certificate chain protection.
   - Per-IP rate limiting on `/api/scan` and bounded local report retention.
3. **Web Hardening (`apps/web`)**
   - Strict HTTP security headers (CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).
   - Strict UUID validation on report lookups (prevents path traversal) and XML entity escaping on SVG badges (prevents reflected SVG XSS).
   - Zero raw error/stack leakage in API responses.
4. **CI/CD & Pre-Commit Gates**
   - Automated GitHub Actions checks on every push/PR: OpenSSL 3.5+ runtime check, static secret & dangerous-sink scanner, `npm audit --audit-level=high`, ESLint + `eslint-plugin-security`, strict TypeScript checks, security unit tests, and full production build.
   - Local pre-commit hook (`.githooks/pre-commit`) enabled via `npm run hooks:install`.

## Reporting a Vulnerability

Please do not open public issues for security vulnerabilities. Report vulnerabilities privately to the repository maintainers via GitHub Security Advisories.
