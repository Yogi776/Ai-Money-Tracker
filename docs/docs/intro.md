---
slug: /
sidebar_position: 1
title: Introduction
---

# AI Money Tracker

A **production-ready personal finance platform** with multi-agent AI, loan optimization, and family budgeting -- built as a TypeScript monorepo.

## What is AI Money Tracker?

AI Money Tracker goes far beyond simple expense tracking. It combines conversational AI, intelligent forecasting, loan optimization, family budgets, gamification, and financial education into a single platform.

### Core Capabilities

| Area | Features |
|------|----------|
| **Smart Tracking** | Conversational expense entry, auto-categorization, daily summaries |
| **AI Assistant** | 9+ specialized agents for data analysis, forecasting, cost saving, goal tracking |
| **Analytics** | Income/expense summaries, category breakdowns, trend analysis, period comparisons |
| **Budgets** | Category-level budgets with weekly/monthly/quarterly/yearly cycles |
| **Loans** | 6 loan types, EMI calculator, amortization schedules, 5 optimization calculators |
| **Recurring** | Automated transaction scheduling with multiple frequencies |
| **Search** | Keyword, semantic, and hybrid search across all transactions |
| **Family** | Household management with roles, shared budgets, shared savings goals |
| **Gamification** | Daily streaks, badges, achievements, challenges |
| **Education** | Financial literacy modules with quizzes and progress tracking |
| **Micro-Savings** | Round-up, percentage, and fixed-amount savings rules |

## Architecture at a Glance

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Web["Next.js 16 - Port 3000"]
    end

    subgraph API["API Layer"]
        Legacy["Legacy Express API - Port 4001"]
        NestAPI["NestJS + Fastify API - Port 4002"]
    end

    subgraph Workers["Worker Layer"]
        BullMQ["BullMQ Processors"]
    end

    subgraph Data["Data Layer"]
        PG["PostgreSQL 16"]
        Redis["Redis 7"]
        OpenAI["OpenAI GPT-4"]
    end

    Web --> Legacy
    Web --> NestAPI
    Legacy --> PG
    Legacy --> Redis
    NestAPI --> PG
    NestAPI --> Redis
    NestAPI --> OpenAI
    Workers --> PG
    Workers --> Redis
```

The project is structured as a **pnpm + Turborepo monorepo** with:

- **4 apps**: `api` (NestJS), `api-legacy` (Express), `web` (Next.js), `workers` (BullMQ)
- **7 shared packages**: `db`, `contracts`, `config`, `logger`, `observability`, `domain`, `testing`
- **Terraform IaC** for AWS deployment (ECS Fargate, RDS, ElastiCache)
- **3 CI/CD pipelines** via GitHub Actions

## Quick Links

- [Prerequisites](/getting-started/prerequisites) -- What you need to get started
- [Quick Start](/getting-started/quick-start) -- Up and running in 5 minutes
- [API Reference](/api-reference/overview) -- Full endpoint documentation
- [Architecture](/architecture/overview) -- System design deep-dive
- [Database Schema](/architecture/database-schema) -- All 35 models documented

## Tech Stack Summary

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 16, React 18, TanStack Query, Tailwind CSS, shadcn/ui |
| **Backend (New)** | NestJS 11, Fastify 5, Prisma 5, Zod, BullMQ |
| **Backend (Legacy)** | Express.js 4, node-cron |
| **Database** | PostgreSQL 16 (pgvector, pg_trgm), Redis 7 |
| **AI** | OpenAI GPT-4, pgvector embeddings |
| **Infra** | Docker, Terraform, ECS Fargate, GitHub Actions |
| **Observability** | OpenTelemetry, Sentry, Pino structured logging |
