# QuantumTrust — Production Deployment Guide (Sprint 2)

This guide deploys **QuantumTrust** with guaranteed **OpenSSL 3.5+** (`X25519MLKEM768`) probing, persistent Supabase Postgres storage, and hardened security defaults for ~\$5/month.

---

## 1. Database Setup (Supabase Free)

1. Create a new Supabase project.
2. Open the **SQL Editor** and execute `supabase/schema.sql`.
3. Copy your project values from **Project Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   - `SUPABASE_SERVICE_ROLE_KEY` (**server-only secret** — never expose with `NEXT_PUBLIC_`)

> **Security Note:** Row-Level Security (RLS) is enabled on all tables. `public.scans` allows read-only access by permalink UUID; `public.rfp_leads` has zero public policies and is strictly writable/readable server-side via `service_role`.

---

## 2. Deploy `apps/prober` (Node 24 / OpenSSL 3.5+ Worker)

Generate a strong 64-char random secret:
```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Option A: Fly.io (Recommended — ~\$5/mo, multi-region ready)
```bash
fly launch --dockerfile apps/prober/Dockerfile --no-deploy --name quantumtrust-prober
fly secrets set PROBER_API_SECRET="<YOUR_64_CHAR_SECRET>" PROBER_REGION="bom"
fly deploy --dockerfile apps/prober/Dockerfile
```

### Option B: Railway / Render
- Point the service Dockerfile path to `apps/prober/Dockerfile` with build context at the repository root (`.`).
- Set environment variables:
  - `NODE_ENV=production`
  - `PORT=8080`
  - `PROBER_API_SECRET=<YOUR_64_CHAR_SECRET>`
  - `PROBER_REGION=us-east` (or `eu-central`, `ap-south`)
- Verify health check:
  ```bash
  curl https://<your-prober-domain>/health
  # Expected: {"ok":true,"openssl":"3.5.x","region":"..."}
  ```

---

## 3. Deploy `apps/web` (Vercel Hobby — \$0)

1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `apps/web` (or configure monorepo build command from repo root: `npm --workspace=packages/pqc-scanner run build && npm --workspace=apps/web run build` with output directory `apps/web/.next`).
3. Configure **Environment Variables** in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` *(Server-side only)*
   - `PROBER_API_URL=https://<your-prober-domain>`
   - `PROBER_API_SECRET=<SAME_64_CHAR_SECRET>`
4. Deploy and run a live test scan against `cloudflare.com`, `github.com`, and `accounts.google.com`.
