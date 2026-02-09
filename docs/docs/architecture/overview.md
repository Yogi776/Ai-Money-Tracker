---
sidebar_position: 1
title: Architecture Overview
---

# Architecture Overview

AI Money Tracker uses a **modular monolith** architecture, deployed as a monorepo and designed for incremental migration from Express.js to NestJS using the strangler pattern.

## High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        direction TB
        subgraph NextJS["Next.js 16 App Router"]
            direction LR
            Pages["Pages"]
            Components["shadcn/ui Components"]
            Hooks["Custom Hooks"]
            Query["TanStack Query"]
        end
    end

    subgraph APILayer["API Layer"]
        direction LR
        subgraph LegacyAPI["Legacy API Port 4001"]
            Express["Express.js + TypeScript"]
        end
        subgraph NewAPI["New API Port 4002"]
            NestJS["NestJS 11 + Fastify 5"]
        end
    end

    subgraph Workers["Worker Layer"]
        direction LR
        RecurringW["Recurring Jobs"]
        NotifW["Notification Jobs"]
        OutboxW["Outbox Relay"]
    end

    subgraph SharedPkgs["Shared Packages"]
        direction LR
        DB["db"]
        Contracts["contracts"]
        Config["config"]
        Logger["logger"]
        Obs["observability"]
        Domain["domain"]
    end

    subgraph DataLayer["Data Layer"]
        direction LR
        PG["PostgreSQL 16"]
        Redis["Redis 7"]
        OpenAI["OpenAI API"]
    end

    Client -->|"HTTP/REST"| APILayer
    APILayer --> SharedPkgs
    Workers --> SharedPkgs
    SharedPkgs -->|"Prisma ORM"| DataLayer
    Workers -->|"ioredis"| Redis
```

## Request Lifecycle (NestJS API)

```mermaid
sequenceDiagram
    participant Client as Client
    participant Fastify as Fastify Server
    participant Guard as JWT Auth Guard
    participant Pipe as Zod Validation Pipe
    participant Controller as Controller
    participant Service as Service Layer
    participant Repo as Repository
    participant DB as PostgreSQL

    Client->>Fastify: HTTP Request
    Fastify->>Fastify: Helmet + CORS + Rate Limit
    Fastify->>Guard: JWT Guard
    Guard->>Guard: Verify Access Token
    Guard->>Fastify: User Context
    Fastify->>Pipe: Zod Validation Pipe
    Pipe->>Pipe: Validate Request Body/Params
    Pipe->>Controller: Validated DTO
    Controller->>Service: Business Logic
    Service->>Repo: Data Access
    Repo->>DB: Prisma Query with RLS
    DB-->>Repo: Results
    Repo-->>Service: Domain Objects
    Service-->>Controller: Response DTO
    Controller-->>Client: JSON Response
```

## Key Design Decisions

### Modular Monolith First

Each feature is a self-contained NestJS module with its own controller, service, and repository. Modules communicate through direct imports today, but the transactional outbox pattern is in place for future event-driven communication when extracting microservices.

### OpenAPI-First REST APIs

All endpoints use Zod schemas for validation, and NestJS Swagger decorators auto-generate OpenAPI specs at runtime. The schemas are shared via the `@money-tracker/contracts` package.

### Row Level Security (RLS)

PostgreSQL RLS policies ensure data isolation at the database level. Every query runs within a user context via `setRLSContext()` from the `@money-tracker/db` package.

### Background Job Processing

BullMQ workers handle recurring transaction generation, notification delivery, and outbox event relay. Jobs are idempotent and include retry logic.

## Security Layers

| Layer | Implementation |
|-------|---------------|
| Transport | HTTPS, Helmet security headers, CSP |
| Authentication | JWT access tokens (short-lived) + refresh token rotation |
| Authorization | Per-user RLS policies in PostgreSQL |
| Input Validation | Zod schemas on every endpoint |
| Rate Limiting | Redis-backed, per-user or per-IP |
| Audit | Append-only audit log for all mutations |
| Secrets | AWS Secrets Manager in production |
