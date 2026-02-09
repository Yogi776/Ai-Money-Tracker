---
sidebar_position: 4
title: Docker Setup
---

# Docker Setup

## Local Development

Docker Compose provides PostgreSQL and Redis for local development.

### Start Services

```bash
# Start database and cache
docker compose -f infra/docker-compose.yml up -d postgres redis

# Or using Make
make docker-up
```

### Stop Services

```bash
docker compose -f infra/docker-compose.yml down

# Or using Make
make docker-down
```

### Service Configuration

| Service | Image | Port | Volume |
|---------|-------|------|--------|
| PostgreSQL | `postgres:16-alpine` | 5432 | `pgdata:/var/lib/postgresql/data` |
| Redis | `redis:7-alpine` | 6379 | `redisdata:/data` |

### Database Initialization

The `infra/init.sql` script runs automatically on first container start:

1. Creates the database
2. Enables PostgreSQL extensions (pgcrypto, uuid-ossp, pg_trgm)
3. Sets up Row Level Security policies
4. Creates performance indexes

## Production Docker

Multi-stage Dockerfile for production builds:

```dockerfile
# Stage 1: Build
FROM node:18-alpine AS builder
WORKDIR /app
COPY . .
RUN corepack enable pnpm
RUN pnpm install --frozen-lockfile
RUN pnpm turbo build --filter=@money-tracker/api

# Stage 2: Production
FROM node:18-alpine AS runner
WORKDIR /app
RUN addgroup --system app && adduser --system app --ingroup app
COPY --from=builder --chown=app:app /app/apps/api/dist ./dist
COPY --from=builder --chown=app:app /app/node_modules ./node_modules
USER app
EXPOSE 4002
HEALTHCHECK --interval=30s --timeout=5s CMD wget -q -O - http://localhost:4002/health/live
CMD ["node", "dist/main.js"]
```

### Build and Run

```bash
# Build
docker build -t money-tracker-api -f apps/api/Dockerfile .

# Run
docker run -p 4002:4002 \
  -e DATABASE_URL=postgresql://... \
  -e REDIS_URL=redis://... \
  -e JWT_SECRET=... \
  money-tracker-api
```

### Security Best Practices

- **Non-root user**: Runs as `app` user
- **Alpine base**: Minimal attack surface
- **Multi-stage**: No build tools in production image
- **Healthcheck**: Built-in liveness probe
- **No secrets in image**: Environment variables only
- **`.dockerignore`**: Excludes node_modules, .env, .git
