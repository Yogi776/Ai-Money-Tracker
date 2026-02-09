---
sidebar_position: 2
title: Monorepo Structure
---

# Monorepo Structure

The project uses **pnpm workspaces** for dependency management and **Turborepo** for build orchestration.

## Directory Layout

```
ai-money-tracker/
├── apps/
│   ├── api/                  # NestJS 11 + Fastify 5 (port 4002)
│   ├── api-legacy/           # Express.js legacy API (port 4001)
│   ├── web/                  # Next.js 16 frontend (port 3000)
│   └── workers/              # BullMQ background workers
├── packages/
│   ├── config/               # Zod environment validation
│   ├── contracts/            # Shared Zod schemas and types
│   ├── db/                   # Prisma client and migrations
│   ├── domain/               # Money value object, date utilities
│   ├── logger/               # Pino structured logging
│   ├── observability/        # OpenTelemetry + Sentry
│   └── testing/              # Test factories and helpers
├── infra/
│   ├── docker-compose.yml    # Local dev (PostgreSQL + Redis)
│   ├── init.sql              # DB extensions and RLS policies
│   └── terraform/            # AWS Infrastructure as Code
├── .github/workflows/
│   ├── ci.yml                # Lint, test, build, security scan
│   ├── deploy-staging.yml    # Auto-deploy to staging
│   └── deploy-production.yml # Manual blue/green deploy
├── k6/                       # Load testing scripts
├── turbo.json                # Turborepo pipeline config
├── pnpm-workspace.yaml       # Workspace definition
├── Makefile                  # Developer commands
└── commitlint.config.js      # Conventional Commits
```

## Package Graph

```mermaid
flowchart TB
    subgraph Apps["apps/"]
        API["api"]
        APILegacy["api-legacy"]
        Web["web"]
        WorkerApp["workers"]
    end

    subgraph Packages["packages/"]
        DB["db"]
        Contracts["contracts"]
        ConfigPkg["config"]
        LoggerPkg["logger"]
        Obs["observability"]
        DomainPkg["domain"]
        TestPkg["testing"]
    end

    API --> DB
    API --> Contracts
    API --> ConfigPkg
    API --> LoggerPkg
    API --> Obs
    API --> DomainPkg

    APILegacy --> DB

    WorkerApp --> DB
    WorkerApp --> ConfigPkg
    WorkerApp --> LoggerPkg
    WorkerApp --> Obs
    WorkerApp --> DomainPkg

    TestPkg --> DB

    Web -.->|"HTTP"| API
    Web -.->|"HTTP"| APILegacy
```

## Apps

### `apps/api` -- NestJS API

The new API built with NestJS 11 and Fastify 5. Contains 20 domain modules (auth, transactions, categories, budgets, recurring, analytics, forecast, search, assistant, loans, challenges, household, education, gamification, notifications, micro-savings, audit, users, health). Each module follows the controller-service-repository pattern.

### `apps/api-legacy` -- Express Legacy API

The original Express.js API. All existing functionality lives here. Traffic is gradually migrating to `apps/api` via the strangler pattern.

### `apps/web` -- Next.js Frontend

Next.js 16 with App Router, TanStack Query, Tailwind CSS, and shadcn/ui components. Contains 20 pages across auth and dashboard routes.

### `apps/workers` -- Background Workers

BullMQ-based job processors for recurring transaction generation, notification delivery, and outbox event relay. Connects to Redis for job queues and PostgreSQL for data access.

## Shared Packages

| Package | Purpose | Key Exports |
|---------|---------|-------------|
| `@money-tracker/db` | Prisma client singleton with RLS helpers | `prisma`, `setRLSContext`, `withRLSContext`, `disconnectDatabase` |
| `@money-tracker/contracts` | Zod validation schemas shared between API and frontend | `SignupSchema`, `CreateTransactionSchema`, `ErrorResponseSchema`, etc. |
| `@money-tracker/config` | Environment variable validation | `baseEnvSchema`, `apiEnvSchema`, `workerEnvSchema` |
| `@money-tracker/logger` | Structured logging with PII redaction | `createLogger`, `createRequestLogger` |
| `@money-tracker/observability` | Distributed tracing and error reporting | `initTracing`, `shutdownTracing`, `initSentry` |
| `@money-tracker/domain` | Domain value objects and utilities | `Money`, `getCurrentPeriod`, `getPreviousPeriods` |
| `@money-tracker/testing` | Test infrastructure | `createUserFactory`, `cleanDatabase`, `createTestToken` |

## Turborepo Pipeline

Tasks are configured in `turbo.json`:

```json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**"] },
    "dev": { "dependsOn": ["^build"], "cache": false, "persistent": true },
    "lint": { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] },
    "test": { "dependsOn": ["^build"] }
  }
}
```

The `^build` dependency ensures shared packages are built before apps that consume them.
