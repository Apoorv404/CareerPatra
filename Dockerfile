# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund
COPY client/ client/
COPY shared/ shared/
ARG VITE_SUPPORT_URL
ARG RENDER_EXTERNAL_URL
ARG VITE_SITE_URL
RUN npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates chromium chromium-sandbox fonts-liberation fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --workspace=server --omit=dev --no-audit --no-fund && npm cache clean --force
ADD --checksum=sha256:700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7 --chmod=0644 https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt /app/supabase.crt
COPY --from=build /app/client/dist/ client/dist/
COPY server/src/ server/src/
COPY shared/ shared/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 CAREERPATRA_DB=postgres \
    CAREERPATRA_PDF_CONCURRENCY=1 \
    CAREERPATRA_CHROME_PATH=/usr/bin/chromium PGSSLROOTCERT=/app/supabase.crt
USER node
EXPOSE 3000
CMD ["node", "server/src/start.js"]
