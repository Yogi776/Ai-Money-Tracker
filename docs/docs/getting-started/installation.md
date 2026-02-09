---
sidebar_position: 2
title: Installation
---

# Installation

## 1. Clone the Repository

```bash
git clone https://github.com/Yogi776/Ai-Money-Tracker.git
cd Ai-Money-Tracker
```

## 2. Install Dependencies

```bash
# Install all workspace dependencies
pnpm install --ignore-scripts

# Build shared packages first
pnpm turbo build --filter='./packages/*'
```

:::note
`--ignore-scripts` is used because the legacy API's postinstall script may fail during initial setup. This is expected and does not affect functionality.
:::

## 3. Start Infrastructure

```bash
# Start PostgreSQL and Redis via Docker
docker compose -f infra/docker-compose.yml up -d postgres redis
```

Verify containers are running:

```bash
docker compose -f infra/docker-compose.yml ps
```

## 4. Configure Environment

Copy the example environment files:

```bash
# Legacy API
cp apps/api-legacy/.env.example apps/api-legacy/.env

# New API
cp apps/api/.env.example apps/api/.env

# Frontend
cp apps/web/.env.example apps/web/.env

# Workers
cp apps/workers/.env.example apps/workers/.env
```

Edit each `.env` file with your values. See [Environment Variables](/getting-started/environment-variables) for details.

## 5. Set Up Database

```bash
# Generate Prisma client
pnpm --filter @money-tracker/db db:generate

# Push schema to database
pnpm --filter @money-tracker/db db:push

# Run seed (optional)
pnpm --filter @money-tracker/db db:seed
```

## 6. Verify Setup

```bash
# Check all services
make status

# Or manually
docker compose -f infra/docker-compose.yml ps
pnpm turbo build --dry-run
```
