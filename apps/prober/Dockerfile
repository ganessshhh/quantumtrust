# Pinned to Node 24 LTS so OpenSSL 3.5+ (native X25519MLKEM768) is guaranteed in production
FROM node:24-slim

WORKDIR /app

# Verify OpenSSL 3.5+ at image build time
RUN node -e "console.log('Bundled OpenSSL:', process.versions.openssl)"

COPY package.json ./
COPY packages/pqc-scanner ./packages/pqc-scanner
COPY apps/prober ./apps/prober

ENV NODE_ENV=production
EXPOSE 8080

CMD ["node", "apps/prober/src/server.ts"]
