# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json turbo.json tsconfig.base.json ./
COPY apps/workers/package.json apps/workers/
COPY apps/workers/tsconfig.json apps/workers/
COPY packages/db/package.json packages/db/
COPY packages/db/tsconfig.json packages/db/
COPY packages/config/package.json packages/config/
COPY packages/config/tsconfig.json packages/config/
COPY packages/logger/package.json packages/logger/
COPY packages/logger/tsconfig.json packages/logger/
COPY packages/observability/package.json packages/observability/
COPY packages/observability/tsconfig.json packages/observability/
COPY packages/domain/package.json packages/domain/
COPY packages/domain/tsconfig.json packages/domain/

RUN pnpm install --frozen-lockfile

COPY packages/ packages/
COPY apps/workers/ apps/workers/

RUN pnpm --filter @money-tracker/db db:generate

# Build all workspace packages (compile TS to JS in dist/)
RUN pnpm --filter '@money-tracker/logger' --filter '@money-tracker/config' --filter '@money-tracker/contracts' --filter '@money-tracker/observability' --filter '@money-tracker/domain' --filter '@money-tracker/db' build

RUN pnpm --filter @money-tracker/workers build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

RUN apk add --no-cache openssl
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# Copy workspace package.json (for pnpm workspace resolution)
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./

# Copy node_modules (production deps already installed)
COPY --from=builder /app/node_modules ./node_modules

# Copy built workspace packages (dist/ only, no raw TS needed)
COPY --from=builder /app/packages/db/package.json packages/db/
COPY --from=builder /app/packages/db/dist/ packages/db/dist/
COPY --from=builder /app/packages/db/node_modules packages/db/node_modules/
COPY --from=builder /app/packages/logger/package.json packages/logger/
COPY --from=builder /app/packages/logger/dist/ packages/logger/dist/
COPY --from=builder /app/packages/config/package.json packages/config/
COPY --from=builder /app/packages/config/dist/ packages/config/dist/
COPY --from=builder /app/packages/observability/package.json packages/observability/
COPY --from=builder /app/packages/observability/dist/ packages/observability/dist/
COPY --from=builder /app/packages/domain/package.json packages/domain/
COPY --from=builder /app/packages/domain/dist/ packages/domain/dist/

# Copy built workers application
COPY --from=builder /app/apps/workers/package.json apps/workers/
COPY --from=builder /app/apps/workers/dist/ apps/workers/dist/
COPY --from=builder /app/apps/workers/node_modules apps/workers/node_modules/

RUN chown -R nodejs:nodejs /app
USER nodejs

# Use node directly -- all workspace packages are now compiled JS
CMD ["node", "apps/workers/dist/main.js"]
