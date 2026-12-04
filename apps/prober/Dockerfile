# Pinned to Node 24 LTS so OpenSSL 3.5+ (native X25519MLKEM768) is guaranteed in production
FROM node:24-slim AS builder

WORKDIR /app

# Verify OpenSSL 3.5+ at image build time
RUN node -e "const [maj, min] = process.versions.openssl.split('.').map(Number); console.log('Bundled OpenSSL:', process.versions.openssl); if (maj < 3 || (maj === 3 && min < 5)) process.exit(1);"

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/pqc-scanner/package.json packages/pqc-scanner/tsconfig.json ./packages/pqc-scanner/
COPY apps/prober/package.json apps/prober/tsconfig.json ./apps/prober/
COPY apps/web/package.json ./apps/web/
COPY packages/cli/package.json ./packages/cli/

RUN npm ci --ignore-scripts

COPY packages/pqc-scanner/src ./packages/pqc-scanner/src
COPY apps/prober/src ./apps/prober/src

RUN npm --workspace=packages/pqc-scanner run build && npm --workspace=apps/prober run build

# Minimal non-root runtime stage
FROM node:24-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY --from=builder /app/package.json ./
COPY --from=builder /app/packages/pqc-scanner/package.json ./packages/pqc-scanner/
COPY --from=builder /app/packages/pqc-scanner/dist ./packages/pqc-scanner/dist
COPY --from=builder /app/apps/prober/package.json ./apps/prober/
COPY --from=builder /app/apps/prober/dist ./apps/prober/dist

# Ensure workspace package resolution works cleanly without devDependencies
RUN mkdir -p node_modules/@quantumtrust && ln -s /app/packages/pqc-scanner node_modules/@quantumtrust/pqc-scanner

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/prober/dist/server.js"]
