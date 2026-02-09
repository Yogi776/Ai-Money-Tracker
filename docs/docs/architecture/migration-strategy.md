---
sidebar_position: 5
title: Migration Strategy
---

# Migration Strategy

The project uses the **strangler pattern** to incrementally migrate from the legacy Express.js API to the new NestJS/Fastify API with zero downtime.

## Migration Phases

```mermaid
flowchart TB
    subgraph Phase1["Phase 1 Current"]
        direction LR
        Web1["Next.js Web"]
        Legacy1["Legacy Express API Port 4001"]
        Web1 -->|"100% traffic"| Legacy1
    end

    subgraph Phase2["Phase 2 Parallel Run"]
        direction LR
        Web2["Next.js Web"]
        Legacy2["Legacy Express API"]
        New2["NestJS API Port 4002"]
        Web2 -->|"Existing endpoints"| Legacy2
        Web2 -->|"New + migrated"| New2
    end

    subgraph Phase3["Phase 3 Cutover"]
        direction LR
        Web3["Next.js Web"]
        New3["NestJS API"]
        Web3 -->|"100% traffic"| New3
    end

    Phase1 --> Phase2 --> Phase2 --> Phase3
```

### Phase 1 -- Current State

The legacy Express API at `apps/api-legacy` serves all production traffic on port 4001. The new NestJS API at `apps/api` is scaffolded with all 20 domain modules, common infrastructure (guards, interceptors, filters, pipes), and OpenAPI documentation.

### Phase 2 -- Parallel Run

Both APIs run simultaneously. The migration approach:

1. **New features** are built exclusively in the NestJS API
2. **Existing endpoints** are migrated module-by-module (auth first, then transactions, categories, etc.)
3. **Frontend switches** endpoint-by-endpoint using `NEXT_PUBLIC_API_URL` environment variable or feature flags
4. **Both APIs** share the same database via `@money-tracker/db`

### Phase 3 -- Cutover

Once all endpoints are migrated, validated, and load-tested:

1. Frontend API URL switches entirely to the NestJS API
2. The legacy API is decommissioned
3. `apps/api-legacy` is removed from the monorepo

## What Has Been Completed

| Component | Status |
|-----------|--------|
| Monorepo structure (pnpm + Turborepo) | Done |
| Shared packages (db, contracts, config, logger, observability, domain, testing) | Done |
| NestJS API shell with Fastify, CORS, Helmet, rate limiting, OpenAPI | Done |
| 20 domain module scaffolds (controller + service + repository) | Done |
| Common infrastructure (JWT guard, Zod pipe, exception filter, logging interceptor) | Done |
| Background workers (BullMQ: recurring, notifications, outbox) | Done |
| CI/CD pipelines (3 workflows) | Done |
| Terraform IaC (VPC, ECS, RDS, ElastiCache, S3/CDN, monitoring, secrets) | Done |
| Prisma schema updates (refresh tokens, device sessions, audit logs, outbox) | Done |
| Performance indexes migration | Done |

## Migration Checklist Per Module

For each module migrated from Express to NestJS:

1. Implement the NestJS controller with Swagger decorators
2. Implement the service with full business logic
3. Implement the repository with Prisma queries
4. Add Zod validation schemas to `@money-tracker/contracts`
5. Write integration tests
6. Update frontend API calls to point to new endpoint
7. Verify with load testing
8. Remove the legacy route
