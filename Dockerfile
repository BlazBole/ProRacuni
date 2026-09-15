FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
# Next.js imports server routes while collecting build metadata. These values are
# build-only placeholders; Compose supplies the real runtime secrets to `app`.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build?schema=public \
    APP_URL=http://localhost:3000 \
    SESSION_PEPPER=build-only-session-pepper-000000000000000000 \
    MFA_CODE_PEPPER=build-only-mfa-pepper-000000000000000000000 \
    IP_HASH_PEPPER=build-only-ip-pepper-0000000000000000000000 \
    SMTP_HOST=localhost \
    SMTP_PORT=1025 \
    SMTP_SECURE=false \
    SMTP_FROM=build@example.invalid
RUN mkdir -p public && npm run db:generate && npm run build

FROM dependencies AS migrator
COPY prisma ./prisma
COPY prisma.config.ts ./prisma.config.ts
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=dependencies /app/node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf /app/fonts/DejaVuSans.ttf
COPY --from=dependencies /app/node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf /app/fonts/DejaVuSans-Bold.ttf
COPY --from=dependencies /app/node_modules/dejavu-fonts-ttf/ttf/DejaVuSansCondensed.ttf /app/fonts/DejaVuSansCondensed.ttf
COPY --from=dependencies /app/node_modules/dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Bold.ttf /app/fonts/DejaVuSansCondensed-Bold.ttf
RUN mkdir -p /app/data/uploads && chown -R nextjs:nodejs /app/data
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
