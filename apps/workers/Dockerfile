# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json turbo.json tsconfig.base.json ./
COPY apps/workers/package.json apps/workers/
COPY apps/workers/tsconfig.json apps/workers/
COPY packages/db/package.json packages/db/
COPY packages/config/package.json packages/config/
COPY packages/logger/package.json packages/logger/
COPY packages/observability/package.json packages/observability/
COPY packages/domain/package.json packages/domain/

RUN pnpm install --frozen-lockfile

COPY packages/ packages/
COPY apps/workers/ apps/workers/

RUN pnpm --filter @money-tracker/db db:generate
RUN pnpm --filter @money-tracker/workers build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

RUN apk add --no-cache openssl
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/workers/dist ./dist
COPY --from=builder /app/apps/workers/package.json ./
COPY --from=builder /app/packages/db/prisma ./prisma

RUN chown -R nodejs:nodejs /app
USER nodejs

CMD ["node", "dist/main.js"]
