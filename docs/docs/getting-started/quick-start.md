---
sidebar_position: 3
title: Quick Start
---

# Quick Start

Get AI Money Tracker running locally in under 5 minutes.

## One-Command Setup

```bash
# Clone and enter
git clone https://github.com/Yogi776/Ai-Money-Tracker.git && cd Ai-Money-Tracker

# Install + start
make setup
```

The `make setup` command runs:
1. `pnpm install --ignore-scripts` -- install dependencies
2. `docker compose up -d` -- start PostgreSQL + Redis
3. `pnpm turbo build --filter='./packages/*'` -- build shared packages
4. Database push and seed

## Start Development Servers

### Option A: All at once

```bash
make dev
```

### Option B: Individual services

```bash
# Terminal 1: Legacy API (port 4001)
make dev-api-legacy

# Terminal 2: Frontend (port 3000)
make dev-web

# Terminal 3: New API (port 4002) - optional
make dev-api

# Terminal 4: Workers - optional
make dev-workers
```

## Access the App

| Service | URL |
|---------|-----|
| Frontend | [http://localhost:3000](http://localhost:3000) |
| Legacy API | [http://localhost:4001/api/v1](http://localhost:4001/api/v1) |
| Legacy Swagger | [http://localhost:4001/api/docs](http://localhost:4001/api/docs) |
| New API | [http://localhost:4002/api/v1](http://localhost:4002/api/v1) |
| New API Swagger | [http://localhost:4002/api/docs](http://localhost:4002/api/docs) |

## First Steps

1. Open [http://localhost:3000](http://localhost:3000)
2. Click **Sign Up** to create an account
3. Add your first transaction (or use Smart Spend to chat it in)
4. Explore the dashboard, budgets, and AI assistant

## Available Make Commands

| Command | Description |
|---------|-------------|
| `make dev` | Start all services |
| `make dev-api-legacy` | Start legacy Express API |
| `make dev-api` | Start new NestJS API |
| `make dev-web` | Start Next.js frontend |
| `make dev-workers` | Start BullMQ workers |
| `make docker-up` | Start Docker containers |
| `make docker-down` | Stop Docker containers |
| `make db-push` | Push Prisma schema to database |
| `make db-seed` | Seed database with sample data |
| `make test` | Run all tests |
| `make lint` | Lint all packages |
| `make format` | Format all code |
| `make clean-all` | Clean all build artifacts |
| `make status` | Show system status |
