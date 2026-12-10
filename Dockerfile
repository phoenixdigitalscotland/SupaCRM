# syntax=docker/dockerfile:1
FROM node:20-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholder for build-time validation in code paths that require it.
ARG DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
ENV DATABASE_URL=$DATABASE_URL
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# App (standalone output)
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Migration runtime (uses drizzle-orm + pg from production node_modules)
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/src/db/migrate.mjs ./src/db/migrate.mjs
COPY --from=builder /app/package.json ./package.json

USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "node src/db/migrate.mjs && node server.js"]
