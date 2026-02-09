---
sidebar_position: 3
title: Tech Stack
---

# Tech Stack

## Frontend

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 16.1.6 | React framework with App Router and Turbopack |
| React | 18.3.1 | UI library |
| TypeScript | 5.6.3 | Type-safe JavaScript |
| TanStack Query | 5.60.2 | Server state management and caching |
| Tailwind CSS | 3.4.15 | Utility-first styling |
| shadcn/ui | (Radix) | Accessible UI component primitives |
| Recharts | 2.14.1 | Chart and data visualization |
| React Hook Form | 7.53.2 | Form state management |
| Zod | 3.23.8 | Schema validation |
| date-fns | 4.1.0 | Date utilities |

## Backend -- NestJS API (New)

| Technology | Version | Purpose |
|------------|---------|---------|
| NestJS | 11.0.0 | Modular framework with dependency injection |
| Fastify | 5.2.0 | High-performance HTTP server (replaces Express) |
| Prisma | 5.22.0 | Type-safe ORM and migration toolkit |
| PostgreSQL | 16 | Primary database (pgvector, pg_trgm, pgcrypto) |
| Redis | 7 | Caching, rate limiting, job queues |
| BullMQ | 5.34.0 | Background job processing |
| JWT | 9.0.2 | Access/refresh token authentication |
| Zod | 3.23.8 | Runtime validation (OpenAPI-first) |
| Pino | 9.5.0 | Structured JSON logging |
| OpenTelemetry | 1.x | Distributed tracing with OTLP export |
| Sentry | 8.45.0 | Error reporting with PII stripping |

## Backend -- Express API (Legacy)

| Technology | Version | Purpose |
|------------|---------|---------|
| Express.js | 4.21.1 | Original web framework |
| node-cron | 4.2.1 | Scheduled task execution |
| bcryptjs | 3.0.3 | Password hashing |
| Swagger UI Express | 5.0.1 | API documentation |

## AI and ML

| Technology | Purpose |
|------------|---------|
| OpenAI GPT-4 | Natural language processing for AI assistant |
| pgvector | Vector similarity search for semantic search |
| Custom Agents | 9+ specialized financial agents (data analyst, forecast, advisor, etc.) |

## DevOps and Tooling

| Technology | Version | Purpose |
|------------|---------|---------|
| pnpm | 9.15.4 | Package manager |
| Turborepo | 2.3.3 | Monorepo build orchestration |
| Docker | -- | Containerization with multi-stage builds |
| GitHub Actions | -- | CI/CD (3 workflows) |
| Terraform | -- | Infrastructure as Code (AWS) |
| Husky | 9.1.7 | Git hooks |
| lint-staged | 15.4.3 | Pre-commit file processing |
| Commitlint | 19.6.1 | Conventional Commit enforcement |
| Prettier | 3.3.3 | Code formatting |
| ESLint | 9.14.0 | Code linting |

## Infrastructure (AWS Reference)

| Service | Purpose |
|---------|---------|
| ECS Fargate | Serverless container orchestration |
| RDS PostgreSQL | Managed database with Multi-AZ |
| ElastiCache Redis | Managed caching and job queues |
| CloudFront + S3 | CDN and static asset hosting |
| WAF | Web application firewall |
| CloudWatch | Metrics, alarms, dashboards |
| Secrets Manager | Credential storage and rotation |
| SNS | Alert notifications |

## Testing

| Tool | Purpose |
|------|---------|
| Jest | Unit and integration testing |
| Supertest | HTTP API testing |
| Playwright | End-to-end browser testing |
| k6 | Load and performance testing |
