<p align="center">
  <img src="https://img.shields.io/badge/AI-Powered-blueviolet?style=for-the-badge&logo=openai" alt="AI Powered"/>
  <img src="https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js"/>
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS"/>
  <img src="https://img.shields.io/badge/Fastify-5-000000?style=for-the-badge&logo=fastify&logoColor=white" alt="Fastify"/>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs" alt="Next.js"/>
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL"/>
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/pnpm-9-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm"/>
  <img src="https://img.shields.io/badge/Turborepo-2-EF4444?style=for-the-badge&logo=turborepo&logoColor=white" alt="Turborepo"/>
  <img src="https://img.shields.io/badge/Terraform-IaC-844FBA?style=for-the-badge&logo=terraform&logoColor=white" alt="Terraform"/>
</p>

<h1 align="center">AI Money Tracker</h1>

<p align="center">
  <strong>A production-ready personal finance platform with multi-agent AI, loan optimization, and family budgeting</strong>
</p>

<p align="center">
  Monorepo &bull; Modular Monolith &bull; OpenAPI-first &bull; Cloud-native &bull; Observable
</p>

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Monorepo Structure](#monorepo-structure)
- [Tech Stack](#tech-stack)
- [AI Multi-Agent System](#ai-multi-agent-system)
- [Data Flow](#data-flow)
- [Features](#features)
- [Quick Start](#quick-start)
- [Makefile Commands](#makefile-commands)
- [API Reference](#api-reference)
- [Project Structure](#project-structure)
- [Security](#security)
- [Testing](#testing)
- [CI/CD](#cicd)
- [Infrastructure](#infrastructure)
- [Migration Strategy](#migration-strategy)

---

## Overview

AI Money Tracker is a full-stack personal finance platform that goes far beyond simple expense tracking. It features a **multi-agent AI system** for personalized insights, a **comprehensive loan optimizer**, **family/household budgeting**, **financial education**, **gamification**, and **smart conversational expense logging** -- all in one application.

The platform is built as a **pnpm + Turborepo monorepo** with a modular monolith architecture, designed for incremental migration from the legacy Express.js backend to a new NestJS/Fastify API using the **strangler pattern**.

```mermaid
flowchart TB
    subgraph App["AI MONEY TRACKER"]
        direction TB

        subgraph Core["Core Features"]
            direction LR
            A["Smart Tracker"]
            B["AI Assistant"]
            C["Analytics"]
            D["Budgets"]
        end

        subgraph Financial["Financial Tools"]
            direction LR
            E["Loan Tracker"]
            F["Recurring"]
            G["Reviews"]
            H["Smart Search"]
        end

        subgraph Engage["Engagement"]
            direction LR
            I["Challenges"]
            J["Gamification"]
            K["Education"]
            L["Family"]
        end

        subgraph Utility["Utility"]
            direction LR
            M["Micro-Savings"]
            N["Notifications"]
            O["Onboarding"]
            P["Forecasting"]
        end

        Core --> Financial
        Core --> Engage
        Financial --> Utility
    end
```

---

## Architecture

### High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["CLIENT LAYER"]
        direction TB
        subgraph NextJS["Next.js 16 - App Router"]
            direction LR
            Pages["Pages"]
            Components["Components - shadcn/ui"]
            Hooks["Custom Hooks"]
            Query["TanStack Query"]
        end
    end

    subgraph APILayer["API LAYER"]
        direction LR
        subgraph LegacyAPI["Legacy API - Port 4001"]
            Express["Express.js + TypeScript"]
        end
        subgraph NewAPI["New API - Port 4002"]
            NestJS["NestJS 11 + Fastify 5"]
        end
    end

    subgraph Workers["WORKER LAYER"]
        direction LR
        BullMQ["BullMQ Processors"]
        Recurring["Recurring Jobs"]
        Notifications["Notification Jobs"]
        Outbox["Outbox Relay"]
    end

    subgraph SharedPkgs["SHARED PACKAGES"]
        direction LR
        DB["@money-tracker/db"]
        Contracts["@money-tracker/contracts"]
        Config["@money-tracker/config"]
        Logger["@money-tracker/logger"]
        Observability["@money-tracker/observability"]
        Domain["@money-tracker/domain"]
    end

    subgraph DataLayer["DATA LAYER"]
        direction LR
        subgraph PostgreSQL["PostgreSQL 16"]
            Tables["30+ Models"]
            Extensions["pgvector, pg_trgm, pgcrypto"]
        end
        subgraph Redis["Redis 7"]
            Cache["Cache"]
            RateLimit["Rate Limits"]
            Queues["Job Queues"]
        end
        subgraph OpenAI["OpenAI API"]
            AI["GPT-4, Embeddings"]
        end
    end

    Client -->|"HTTP/REST"| APILayer
    APILayer --> SharedPkgs
    Workers --> SharedPkgs
    SharedPkgs -->|"Prisma ORM"| DataLayer
    Workers -->|"ioredis"| Redis
```

### Architecture Sequence Flow (New API)

```mermaid
sequenceDiagram
    participant User as User
    participant Next as Next.js Frontend
    participant Fastify as NestJS/Fastify API
    participant Guard as JWT Auth Guard
    participant Pipe as Zod Validation Pipe
    participant Service as Service Layer
    participant Prisma as Prisma ORM
    participant PG as PostgreSQL
    participant Redis as Redis
    participant OpenAI as OpenAI
    participant Worker as BullMQ Worker

    User->>Next: User Action
    Next->>Fastify: HTTP Request

    Fastify->>Fastify: Helmet Security Headers
    Fastify->>Fastify: CORS Check
    Fastify->>Fastify: Rate Limit Check
    Fastify->>Guard: JWT Guard
    Guard->>Guard: Verify Access Token
    Fastify->>Pipe: Zod Validation Pipe

    alt Database Query
        Pipe->>Service: Validated DTO
        Service->>Prisma: Query Data
        Prisma->>PG: SQL with RLS
        PG-->>Prisma: Results
        Prisma-->>Service: Data
    end

    alt Cache Operation
        Service->>Redis: Get/Set Cache
        Redis-->>Service: Cached Data
    end

    alt AI Operation
        Service->>OpenAI: AI Request
        OpenAI-->>Service: AI Response
    end

    alt Background Job
        Service->>Redis: Enqueue BullMQ Job
        Redis->>Worker: Process Job
    end

    Service-->>Next: HTTP Response
    Next-->>User: UI Update
```

### Monorepo Package Graph

```mermaid
flowchart TB
    subgraph Apps["apps/"]
        APILegacy["api-legacy - Express, port 4001"]
        API["api - NestJS/Fastify, port 4002"]
        Web["web - Next.js 16, port 3000"]
        WorkerApp["workers - BullMQ processors"]
    end

    subgraph Packages["packages/"]
        DB["db - Prisma client + migrations"]
        Contracts["contracts - Zod schemas + types"]
        ConfigPkg["config - Env validation"]
        LoggerPkg["logger - Pino structured logging"]
        Obs["observability - OTel + Sentry"]
        DomainPkg["domain - Money, date utils"]
        TestingPkg["testing - Factories + helpers"]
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

    Web -.->|"HTTP calls"| API
    Web -.->|"HTTP calls"| APILegacy
```

---

## Monorepo Structure

```
ai-money-tracker/
  apps/
    api/                  NestJS v11 + Fastify 5 (new API, port 4002)
    api-legacy/           Express.js (strangler pattern, port 4001)
    web/                  Next.js 16 + React (port 3000)
    workers/              BullMQ background job processors
  packages/
    config/               Zod-based environment validation schemas
    contracts/            Shared Zod schemas and TypeScript types
    db/                   Prisma client, migrations, RLS helpers
    domain/               Money value object, date range utilities
    logger/               Pino structured logging with PII redaction
    observability/        OpenTelemetry tracing + Sentry error reporting
    testing/              Test factories, DB helpers, mock auth tokens
  infra/
    docker-compose.yml    PostgreSQL 16 + Redis 7 for local dev
    init.sql              DB extensions and RLS policies
    terraform/            AWS IaC (ECS, RDS, ElastiCache, S3, CloudFront)
      environments/
        dev/
        production/
      modules/
        networking/       VPC, subnets, NAT, security groups
        ecs/              Fargate services, task definitions, ALB
        rds/              PostgreSQL RDS with Multi-AZ
        elasticache/      Redis cluster
        s3-cdn/           S3 buckets + CloudFront distribution
        monitoring/       CloudWatch dashboards, alarms, SNS
        secrets/          AWS Secrets Manager
      shared/
        state-bucket/     S3 backend + DynamoDB locking for Terraform
  .github/workflows/
    ci.yml                Lint, typecheck, test, security scan, Docker build
    deploy-staging.yml    Auto-deploy to staging on develop push
    deploy-production.yml Manual blue/green deploy with smoke tests
  k6/
    load-test.js          k6 load testing script
  turbo.json              Turborepo task pipeline configuration
  pnpm-workspace.yaml     pnpm workspace definition
  Makefile                Developer-friendly command shortcuts
  commitlint.config.js    Conventional Commits enforcement
```

### Shared Packages

| Package | Description |
|---------|-------------|
| `@money-tracker/db` | Singleton Prisma client with RLS context helpers (`setRLSContext`, `withRLSContext`), connection pooling, keep-alive pings |
| `@money-tracker/contracts` | Zod schemas for auth, transactions, categories, budgets, loans, recurring rules; shared error/success envelopes, pagination |
| `@money-tracker/config` | Zod-validated environment schemas (`baseEnvSchema`, `apiEnvSchema`, `workerEnvSchema`) with dotenv loading |
| `@money-tracker/logger` | `createLogger` factory producing Pino loggers with PII redaction, `createRequestLogger` for HTTP logging |
| `@money-tracker/observability` | `initTracing` (OpenTelemetry SDK with OTLP exporter), `initSentry` (error reporting with PII stripping) |
| `@money-tracker/domain` | `Money` value object for safe financial calculations, date range utilities (`getCurrentPeriod`, `getPreviousPeriods`) |
| `@money-tracker/testing` | `createUserFactory`, `cleanDatabase`, `resetSequences`, `createTestToken` for test environments |

---

## Tech Stack

### Frontend

| Technology | Purpose |
|------------|---------|
| **Next.js 16** | React framework with App Router (Turbopack) |
| **React 18** | UI library with concurrent features |
| **TypeScript 5.6** | Type-safe JavaScript |
| **TanStack Query 5** | Server state management and caching |
| **Tailwind CSS 3** | Utility-first styling |
| **shadcn/ui** | Accessible UI components (Radix primitives) |
| **Recharts** | Data visualization |
| **React Hook Form + Zod** | Form management and schema validation |

### Backend (New -- NestJS API)

| Technology | Purpose |
|------------|---------|
| **NestJS 11** | Modular monolith framework with dependency injection |
| **Fastify 5** | High-performance HTTP adapter (replaces Express) |
| **TypeScript 5.6** | End-to-end type safety |
| **Prisma 5** | ORM and database toolkit with type-safe queries |
| **PostgreSQL 16** | Primary database with pgvector, pg_trgm |
| **Redis 7** | Caching, rate limiting, job queues |
| **BullMQ 5** | Background job processing (recurring, notifications, outbox) |
| **JWT** | Access/refresh token rotation |
| **Pino** | Structured JSON logging |
| **Zod** | Runtime schema validation (OpenAPI-first) |
| **OpenTelemetry** | Distributed tracing (OTLP export) |
| **Sentry** | Error reporting with PII stripping |

### Backend (Legacy -- Express API, migration in progress)

| Technology | Purpose |
|------------|---------|
| **Express.js 4** | Original web framework |
| **node-cron** | Task scheduling |
| **bcryptjs** | Password hashing |
| **Swagger UI Express** | API documentation |

### AI and ML

| Technology | Purpose |
|------------|---------|
| **OpenAI GPT-4** | Natural language processing |
| **pgvector** | Vector similarity search |
| **Custom Agents** | 9+ specialized financial AI agents |

### DevOps and Tooling

| Technology | Purpose |
|------------|---------|
| **pnpm 9** | Fast, disk-efficient package manager |
| **Turborepo 2** | Monorepo build orchestration with caching |
| **Docker** | Containerization (multi-stage builds) |
| **GitHub Actions** | CI/CD pipelines (lint, test, build, deploy) |
| **Terraform** | Infrastructure as Code for AWS |
| **Husky + lint-staged** | Git hooks for pre-commit quality checks |
| **Commitlint** | Conventional Commits enforcement |
| **Prettier + ESLint** | Code formatting and linting |

### Infrastructure (AWS Reference)

| Technology | Purpose |
|------------|---------|
| **ECS Fargate** | Serverless container orchestration |
| **RDS PostgreSQL** | Managed database with Multi-AZ |
| **ElastiCache Redis** | Managed caching and queues |
| **CloudFront + S3** | CDN and static asset hosting |
| **WAF** | Web application firewall |
| **CloudWatch** | Metrics, alarms, dashboards |
| **Secrets Manager** | Credential storage and rotation |

### Testing

| Technology | Purpose |
|------------|---------|
| **Jest** | Unit and integration testing |
| **Supertest** | HTTP API integration tests |
| **Playwright** | End-to-end browser testing |
| **k6** | Load and performance testing |
| **OpenAPI Contract** | Contract testing against API spec |

---

## AI Multi-Agent System

The AI Assistant uses a sophisticated **multi-agent orchestration pattern** where specialized agents handle different types of financial queries.

### Agent Architecture

```mermaid
flowchart TB
    subgraph Orchestrator["AI ASSISTANT ORCHESTRATOR"]
        direction TB

        subgraph Classifier["Intent Classifier"]
            IC1["Keyword Scoring"]
            IC2["Entity Extraction"]
            IC3["Multi-intent Detection"]
        end

        Router["Agent Router"]

        Classifier --> Router

        subgraph Agents1["Specialized Agents - Row 1"]
            direction LR
            DA["Data Analyst"]
            CS["Cost Saving"]
            CO["Cost Optimizer"]
            FA["Forecast"]
            GA["Goal Agent"]
        end

        subgraph Agents2["Specialized Agents - Row 2"]
            direction LR
            SA["Scenario"]
            AA["Advisor"]
            BA["Benchmark"]
            FAssist["Finance Assistant"]
        end

        Router --> Agents1
        Router --> Agents2
    end
```

### Agent Capabilities

| Agent | Capabilities | Example Queries |
|-------|--------------|-----------------|
| **Data Analyst** | SQL queries, aggregations, trend analysis | "How much did I spend last month?" |
| **Cost Saving** | Identify savings opportunities | "Where can I cut expenses?" |
| **Cost Optimizer** | Create actionable budget plans | "Create a budget plan for me" |
| **Forecast** | ML-based spending predictions | "What will I spend next month?" |
| **Goal** | Goal tracking, affordability checks | "Can I afford a 50,000 purchase?" |
| **Scenario** | What-if simulations | "What if I reduce dining by 20%?" |
| **Advisor** | Financial health assessment | "Give me financial advice" |
| **Benchmark** | Industry comparisons | "Am I spending too much on food?" |
| **Finance Assistant** | Format responses, generate insights | Natural language responses |

### Query Processing Flow

```mermaid
sequenceDiagram
    participant User as User
    participant Input as Natural Language Input
    participant IC as Intent Classifier
    participant Router as Agent Router
    participant Agent as Specialized Agent
    participant DB as Database
    participant Format as Response Formatter

    User->>Input: "How much did I spend on food?"
    Input->>IC: Process Query

    IC->>IC: Extract Entities
    Note over IC: Category: food, Timeframe: last month, Intent: data_query

    IC->>Router: Classified Intent
    Router->>Router: Select Best Agent
    Router->>Agent: Route to Data Analyst

    Agent->>DB: Execute SQL Query
    DB-->>Agent: Query Results

    Agent->>Agent: Analyze Data
    Agent->>Format: Raw Results + Insights

    Format->>Format: Generate NL Response
    Format-->>User: "You spent 12,500 on food..."
```

### Multi-Agent Orchestration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant O as Orchestrator
    participant IC as Intent Classifier
    participant DA as Data Analyst
    participant FA as Forecast Agent
    participant CS as Cost Saving
    participant FM as Finance Assistant

    U->>O: "Analyze my spending and suggest savings"
    O->>IC: Classify Intent

    IC->>IC: Detect Multi-Intent
    Note over IC: Intents: data_query + savings

    IC-->>O: Multiple Intents Detected

    par Parallel Agent Execution
        O->>DA: Get Spending Data
        DA-->>O: Spending Breakdown
    and
        O->>FA: Get Forecast
        FA-->>O: Next Month Prediction
    and
        O->>CS: Find Savings
        CS-->>O: Savings Opportunities
    end

    O->>FM: Combine Results
    FM->>FM: Format Response
    FM-->>U: Comprehensive Analysis
```

---

## Data Flow

### Transaction Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Frontend - Next.js
    participant B as Backend API
    participant D as Database - PostgreSQL
    participant R as Redis - Cache

    U->>F: Add Expense
    activate F
    F->>B: POST /api/v1/transactions
    activate B

    B->>B: Validate JWT Cookie
    B->>B: Validate Input (Zod)

    B->>D: INSERT Transaction
    activate D
    D->>D: Generate Search Vector
    D->>D: Create Embedding (pgvector)
    D-->>B: Transaction Created
    deactivate D

    B->>R: Invalidate Cache
    B-->>F: 201 Created + Transaction
    deactivate B

    F->>F: Update TanStack Query Cache
    F-->>U: UI Updated
    deactivate F
```

### Authentication Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant D as Database

    rect rgb(232, 245, 233)
        Note over U,D: Login Flow
        U->>F: Enter Credentials
        F->>B: POST /api/v1/auth/login
        B->>D: Find User by Email
        D-->>B: User Record
        B->>B: Compare Password (bcrypt)
        B->>B: Generate JWT Access + Refresh Token
        B->>D: Store RefreshToken + DeviceSession
        B-->>F: Set httpOnly Cookies + User Data
        F-->>U: Redirect to Dashboard
    end

    rect rgb(227, 242, 253)
        Note over U,D: Authenticated Request
        U->>F: Access Protected Page
        F->>B: GET /api/v1/transactions (Cookie Auto-sent)
        B->>B: Verify JWT from Cookie
        B->>B: Extract userId
        B->>D: Query with RLS (userId)
        D-->>B: User Data Only
        B-->>F: Protected Resource
        F-->>U: Display Data
    end

    rect rgb(255, 243, 224)
        Note over U,D: Token Refresh
        U->>F: Access Token Expired
        F->>B: POST /api/v1/auth/refresh (Refresh Cookie)
        B->>D: Validate Refresh Token
        B->>B: Rotate Tokens
        B->>D: Store New Refresh Token, Revoke Old
        B-->>F: New Access + Refresh Tokens
        F-->>U: Seamless Session Continuity
    end
```

### Forecast Generation Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant A as AI Assistant
    participant F as Forecast Agent
    participant D as Database
    participant C as Cache

    U->>A: "What will I spend next month?"
    A->>A: Classify Intent - forecast
    A->>F: Request Forecast

    F->>C: Check Cache
    alt Cache Hit
        C-->>F: Return Cached Forecast
    else Cache Miss
        F->>D: Fetch 6-month History
        D-->>F: Transaction Data

        F->>F: Analyze Patterns
        Note over F: Seasonality, Trends, Anomalies

        F->>F: Apply ML Models
        Note over F: Moving Avg, Ensemble, Confidence

        F->>F: Generate Recommendations
        F->>C: Store in Cache (TTL: 1hr)
    end

    F-->>A: Forecast Results
    A->>A: Format Response
    A-->>U: "You will likely spend 45,000..."
```

### Real-time Data Sync

```mermaid
sequenceDiagram
    participant U1 as User - Tab 1
    participant U2 as User - Tab 2
    participant F as Frontend
    participant Q as TanStack Query
    participant B as Backend

    U1->>F: Add Transaction
    F->>B: POST /transactions
    B-->>F: Success
    F->>Q: Invalidate transactions
    Q->>Q: Mark Stale

    Note over Q: Automatic Refetch

    Q->>B: GET /transactions
    B-->>Q: Fresh Data
    Q-->>U1: Updated View
    Q-->>U2: Updated View

    Note over U1,U2: Both tabs show same fresh data
```

---

## Features

### Smart Tracker (AI-Powered Expense Logging)
- **Conversational Expense Entry** -- Type expenses in natural language ("spent 500 on groceries")
- **Auto-Categorization** -- AI assigns the correct category automatically
- **Multi-Category Selection** -- Log multiple expenses in one message
- **Daily Summary Table** -- Structured table view of today's spending
- **Spending Analytics Charts** -- Visual breakdown by category with interactive charts
- **Quick Replies** -- One-tap suggestions for common actions

### Dashboard and Analytics
- **Income/Expense Overview** -- Total income, expenses, net savings, savings rate
- **Category Breakdowns** -- Pie and bar charts by spending category
- **Trend Analysis** -- Day-of-week analysis, monthly trends
- **Period Comparison** -- Month-over-month, quarter-over-quarter comparison
- **Custom Date Ranges** -- Filter by this month, last month, quarterly, yearly, or custom

### Transaction Management
- **Full CRUD** -- Add, edit, delete income and expense transactions
- **Rich Filters** -- Filter by type, category, date range, amount, payment method, platform, transaction mode
- **Pagination** -- Efficient browsing of transaction history
- **On-the-Fly Categories** -- Create new categories directly while adding transactions

### Budget Management
- **Category-Level Budgets** -- Set spending limits per category
- **Flexible Periods** -- Weekly, monthly, quarterly, or yearly budget cycles
- **Progress Tracking** -- Real-time progress bars showing budget utilization
- **Over-Budget Alerts** -- Notifications when spending approaches or exceeds limits
- **Summary Stats** -- Total budgeted, total spent, on-track count, over-budget count

### Recurring Transactions
- **Automated Scheduling** -- Auto-generate transactions on schedule
- **Multiple Frequencies** -- Daily, weekly, monthly, quarterly, yearly
- **Pause / Resume** -- Temporarily disable recurring rules
- **Upcoming Preview** -- See what transactions are coming next

### Loan Tracker
- **6 Loan Types** -- Personal, home, auto, education, credit card, other
- **EMI Calculator** -- Instant EMI preview with reducing balance and simple interest
- **Amortization Schedule** -- Full month-by-month breakdown (paginated)
- **Payment Tracking** -- Log EMI payments, prepayments, and fees manually
- **Dashboard KPIs** -- EMI, total payable, total interest, paid to date, remaining balance, progress %, estimated close date
- **3 Interactive Charts** -- Principal vs interest (stacked area), remaining balance trend (line), cumulative paid (line)
- **5 Optimization Calculators:**
  - Monthly Extra Payment -- see how extra payments shorten tenure
  - Lump Sum Prepayment -- model one-time principal reductions
  - Tenure Reduction -- calculate required EMI increase for shorter tenure
  - Target Close Date -- find the EMI needed to finish by a specific date
  - EMI Increase -- see new tenure when EMI is raised
- **Scenario Comparison Table** -- Compare all scenarios ranked by net savings
- **Best Option Suggestion** -- Rule-based ranking with plain-English explanation
- **Personalized Tips** -- Context-aware financial tips based on loan characteristics

### Financial Reviews
- **Weekly Reviews** -- Week-over-week spending comparison and insights
- **Monthly Reviews** -- Full monthly performance breakdown
- **Budget Performance** -- How each budget category performed
- **Category Breakdowns** -- Detailed per-category analysis

### AI Assistant (Multi-Agent)
- **9+ Specialized Agents** -- Data Analyst, Cost Saving, Forecast, Goal, Scenario, Advisor, Benchmark, Coaching, and more
- **Natural Language Queries** -- Ask anything about your finances in plain English
- **Model Selection** -- Choose between GPT-4o-mini, GPT-4o, GPT-4 Turbo, GPT-3.5
- **Conversation History** -- Persistent chat with message history
- **Rich Visualizations** -- Inline charts, tables, and data breakdowns in responses
- **Contextual Suggestions** -- Follow-up query suggestions after each response

### Smart Search
- **Three Search Modes** -- Keyword, semantic (meaning-based), and hybrid
- **Natural Language Queries** -- "Show me large purchases last month"
- **Filters and Grouping** -- Group results by date, category, or merchant
- **Saved Searches** -- Save and re-run frequent searches
- **CSV Export** -- Export search results to spreadsheet

### Challenges
- **Challenge Types** -- No-spend days, reduce category spending, savings boost, custom
- **Progress Tracking** -- Real-time progress percentage
- **Suggested Challenges** -- Pre-built challenge templates
- **Date Ranges** -- Set start and end dates for each challenge

### Financial Education
- **Learning Modules** -- Structured content across budgeting, investing, debt, savings, taxes
- **Difficulty Levels** -- Beginner, intermediate, advanced
- **Quizzes** -- Test knowledge with scored assessments
- **Progress Tracking** -- Track completed modules and scores
- **Rich Content** -- Formatted lessons with examples and key takeaways

### Family / Household
- **Create and Join Households** -- Multi-member household management
- **Role-Based Access** -- Owner, admin, member, viewer roles
- **Member Invitations** -- Email-based invite system with expiration
- **Shared Budgets** -- Collaborative budget tracking across the household
- **Shared Savings Goals** -- Set and track shared financial goals together

### Gamification
- **Daily Streaks** -- Track consecutive days of expense logging
- **Streak Countdown Timer** -- 24-hour countdown showing time until streak expires
- **Freeze and Restore** -- Protect streaks from accidental breaks
- **Badges and Achievements** -- Earn rewards for financial milestones

### Notifications
- **Budget Alerts** -- Warnings when budgets approach limits
- **Streak Reminders** -- Notifications before streaks expire
- **System Notifications** -- Important account and feature updates
- **Mark Read** -- Bulk or individual notification management

### Micro-Savings
- **Round-Up Rules** -- Round transactions to nearest 10/50/100 and save the difference
- **Percentage Rules** -- Auto-save a percentage of each transaction
- **Fixed Amount Rules** -- Save a fixed amount on each trigger
- **Goal Linking** -- Connect savings rules to specific financial goals

### Onboarding
- **30-Day Journey** -- Guided onboarding covering all features step by step
- **Progress Tracking** -- See completed vs remaining onboarding steps
- **Skip Option** -- Experienced users can skip the tour

### Settings and Account
- **Privacy Mode** -- Hide sensitive financial data on screen
- **Account Management** -- Profile and password settings
- **Subscription Tiers** -- Free, Pro, and Premium plans with feature gating

---

## Quick Start

### Prerequisites

- **Node.js 20+**
- **pnpm 9+** (install via `corepack enable && corepack prepare pnpm@9.15.4 --activate`)
- **Docker Desktop** (recommended for local PostgreSQL and Redis)
- **Make** (comes pre-installed on macOS and Linux)

### One Command Setup (Recommended)

```bash
# Clone the repository
git clone https://github.com/your-org/Ai-Money-Tracker.git
cd Ai-Money-Tracker

# Install dependencies, start Docker, setup database
make setup

# Start development servers (Legacy API + Web Frontend)
make dev
```

### Step by Step Setup

```bash
# 1. Install dependencies
pnpm install --ignore-scripts

# 2. Generate Prisma client
cd apps/api-legacy && npx prisma generate && cd ../..

# 3. Start Docker containers (PostgreSQL + Redis)
make docker-up

# 4. Push database schema
make db-push

# 5. Seed sample data (optional)
make db-seed

# 6. Start development servers
make dev
```

### Running Individual Services

```bash
# Legacy Express API only (port 4001)
make dev-api-legacy

# New NestJS API only (port 4002)
make dev-api

# Next.js frontend only (port 3000)
make dev-web

# Background workers only
make dev-workers
```

### Access Points

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Legacy API | http://localhost:4001 |
| Legacy API Docs (Swagger) | http://localhost:4001/api/docs |
| NestJS API | http://localhost:4002 |
| NestJS API Docs (Swagger) | http://localhost:4002/api/docs |
| Database GUI | `make db-studio` |

### Demo Credentials

After seeding (`make db-seed`):
- **Email:** `demo@moneytracker.com`
- **Password:** `Demo@123456`

### Environment Configuration

Copy the example environment file and adjust values:

```bash
cp infra/.env.example infra/.env
```

Key environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql://moneytracker:moneytracker_secret@localhost:5432/moneytracker` | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection string |
| `JWT_SECRET` | (required) | JWT signing secret (min 32 chars) |
| `PORT` | `4001` | Legacy API port |
| `API_PORT` | `4002` | NestJS API port |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed CORS origins |
| `OPENAI_API_KEY` | (optional) | OpenAI API key for AI features |
| `OPENAI_MODEL` | `gpt-4-turbo-preview` | OpenAI model to use |
| `LOG_LEVEL` | `debug` | Pino log level |
| `SENTRY_DSN` | (optional) | Sentry error reporting DSN |

---

## Makefile Commands

Run `make help` for all available commands. Key commands:

### Development

| Command | Description |
|---------|-------------|
| `make dev` | Run Legacy API + Web in development mode |
| `make dev-api-legacy` | Run legacy API in development mode (port 4001) |
| `make dev-api` | Run new NestJS API in development mode (port 4002) |
| `make dev-web` | Run frontend in development mode (port 3000) |
| `make dev-workers` | Run background workers |
| `make all` | Start everything: Docker, push DB, and run dev servers |

### Build and Quality

| Command | Description |
|---------|-------------|
| `make build` | Build all packages and apps |
| `make lint` | Run linters on all packages |
| `make typecheck` | Run TypeScript type checking |
| `make format` | Format code with Prettier |

### Testing

| Command | Description |
|---------|-------------|
| `make test` | Run all tests |
| `make test-api` | Run API tests |
| `make test-web` | Run frontend tests |
| `make test-e2e` | Run end-to-end tests (Playwright) |
| `make test-integration` | Run integration tests |

### Docker

| Command | Description |
|---------|-------------|
| `make docker-up` | Start PostgreSQL + Redis containers |
| `make docker-down` | Stop Docker containers |
| `make docker-logs` | View Docker container logs |
| `make docker-clean` | Stop and remove containers, volumes, networks |
| `make check-docker` | Check if Docker daemon is running |

### Database

| Command | Description |
|---------|-------------|
| `make db-generate` | Generate Prisma client |
| `make db-migrate` | Run database migrations (development) |
| `make db-migrate-prod` | Run database migrations (production) |
| `make db-push` | Push schema changes to database |
| `make db-seed` | Seed the database with sample data |
| `make db-studio` | Open Prisma Studio (database GUI) |

### Utilities

| Command | Description |
|---------|-------------|
| `make install` | Install all dependencies (pnpm) |
| `make setup` | First-time setup: install deps, start Docker, setup DB |
| `make status` | Show status of all services |
| `make stop-ports` | Stop processes on dev ports (3000, 4001, 4002) |
| `make stop` | Stop all running processes and Docker containers |
| `make clean` | Clean all node_modules and build artifacts |
| `make clean-all` | Full cleanup: stop + clean + docker-clean |

---

## API Reference

### Endpoints Overview

| Module | Method | Endpoint | Description |
|--------|--------|----------|-------------|
| **Auth** | POST | `/api/v1/auth/signup` | Register new user |
| | POST | `/api/v1/auth/login` | Login |
| | POST | `/api/v1/auth/logout` | Logout |
| | GET | `/api/v1/auth/me` | Get current user |
| | POST | `/api/v1/auth/forgot-password` | Request password reset |
| | POST | `/api/v1/auth/reset-password` | Reset password with token |
| | POST | `/api/v1/auth/refresh` | Refresh access token |
| **Transactions** | GET | `/api/v1/transactions` | List with filters and pagination |
| | POST | `/api/v1/transactions` | Create transaction |
| | GET | `/api/v1/transactions/:id` | Get transaction |
| | PATCH | `/api/v1/transactions/:id` | Update transaction |
| | DELETE | `/api/v1/transactions/:id` | Delete transaction |
| **Categories** | GET | `/api/v1/categories` | List categories |
| | POST | `/api/v1/categories` | Create category |
| | PATCH | `/api/v1/categories/:id` | Update category |
| | DELETE | `/api/v1/categories/:id` | Delete category |
| **Budgets** | GET | `/api/v1/budgets` | List budgets |
| | POST | `/api/v1/budgets` | Create budget |
| | PATCH | `/api/v1/budgets/:id` | Update budget |
| | DELETE | `/api/v1/budgets/:id` | Delete budget |
| **Recurring** | GET | `/api/v1/recurring` | List recurring rules |
| | POST | `/api/v1/recurring` | Create rule |
| | PATCH | `/api/v1/recurring/:id` | Update rule |
| | DELETE | `/api/v1/recurring/:id` | Delete rule |
| **Analytics** | GET | `/api/v1/analytics/summary` | Income/expense summary |
| | GET | `/api/v1/analytics/categories` | Category breakdown |
| | GET | `/api/v1/analytics/trends` | Spending trends |
| **Forecast** | POST | `/api/v1/forecast/run` | Generate forecast |
| | GET | `/api/v1/forecast/latest` | Get latest forecast |
| **Search** | GET | `/api/v1/search` | Keyword/semantic/hybrid search |
| **Assistant** | POST | `/api/v1/assistant/conversations` | Create conversation |
| | GET | `/api/v1/assistant/conversations` | List conversations |
| | GET | `/api/v1/assistant/conversations/:id/messages` | Get messages |
| | POST | `/api/v1/assistant/conversations/:id/message` | Send message |
| **Smart Chat** | POST | `/api/v1/chat` | Send chat message |
| | GET | `/api/v1/chat/daily` | Get daily expense summary |
| | GET | `/api/v1/chat/state` | Get current chat state |
| | GET | `/api/v1/chat/categories` | Get available categories |
| | GET | `/api/v1/chat/analytics` | Get spending analytics |
| | POST | `/api/v1/chat/reset` | Reset chat conversation |
| **Loans** | GET | `/api/v1/loans` | List loans |
| | POST | `/api/v1/loans` | Create loan |
| | GET | `/api/v1/loans/:id` | Get loan detail + dashboard |
| | PUT | `/api/v1/loans/:id` | Update loan |
| | DELETE | `/api/v1/loans/:id` | Soft-delete loan |
| | GET | `/api/v1/loans/:id/payments` | List loan payments |
| | POST | `/api/v1/loans/:id/payments` | Add payment |
| | DELETE | `/api/v1/loans/:id/payments/:pid` | Delete payment |
| | GET | `/api/v1/loans/:id/recommendations` | Get optimization scenarios |
| **Challenges** | GET | `/api/v1/challenges` | List challenges |
| | POST | `/api/v1/challenges` | Create challenge |
| | PATCH | `/api/v1/challenges/:id` | Update challenge |
| | DELETE | `/api/v1/challenges/:id` | Delete challenge |
| **Household** | POST | `/api/v1/household` | Create household |
| | GET | `/api/v1/household` | Get user's household |
| | POST | `/api/v1/household/invite` | Invite member |
| | POST | `/api/v1/household/join` | Join via invite token |
| | CRUD | `/api/v1/household/budgets` | Shared budget management |
| | CRUD | `/api/v1/household/goals` | Shared goal management |
| **Education** | GET | `/api/v1/education/modules` | List education modules |
| | GET | `/api/v1/education/modules/:id` | Get module content |
| | POST | `/api/v1/education/progress` | Submit quiz / mark complete |
| | GET | `/api/v1/education/progress` | Get user progress |
| **Gamification** | GET | `/api/v1/gamification/streak` | Get current streak |
| | POST | `/api/v1/gamification/streak/freeze` | Freeze streak |
| | POST | `/api/v1/gamification/streak/restore` | Restore streak |
| | GET | `/api/v1/gamification/badges` | List badges |
| **Notifications** | GET | `/api/v1/notifications` | List notifications |
| | PATCH | `/api/v1/notifications/:id/read` | Mark as read |
| | POST | `/api/v1/notifications/read-all` | Mark all as read |
| **Micro-Savings** | GET | `/api/v1/micro-savings` | List savings rules |
| | POST | `/api/v1/micro-savings` | Create rule |
| | PATCH | `/api/v1/micro-savings/:id` | Update rule |
| | DELETE | `/api/v1/micro-savings/:id` | Delete rule |
| **Reviews** | GET | `/api/v1/reviews/weekly` | Weekly financial review |
| | GET | `/api/v1/reviews/monthly` | Monthly financial review |
| **Onboarding** | GET | `/api/v1/onboarding/progress` | Get onboarding progress |
| | POST | `/api/v1/onboarding/step` | Complete onboarding step |
| | GET | `/api/v1/onboarding/privacy-mode` | Get privacy mode status |
| | POST | `/api/v1/onboarding/privacy-mode` | Toggle privacy mode |
| **Health** | GET | `/health/live` | Liveness probe |
| | GET | `/health/ready` | Readiness probe (DB + Redis) |
| **Audit** | GET | `/api/v1/audit` | Query audit log (admin) |

---

## Project Structure

```mermaid
flowchart TB
    subgraph Root["AI-Money-Tracker Monorepo"]
        direction TB

        subgraph AppsGroup["apps/"]
            direction TB
            subgraph APINew["api/ -- NestJS 11 + Fastify 5"]
                direction TB
                APIMain["src/main.ts"]
                APIModules["src/modules/ -- 20 domain modules"]
                APICommon["src/common/ -- guards, pipes, interceptors, filters"]
            end
            subgraph APILeg["api-legacy/ -- Express.js"]
                direction TB
                LegSrc["src/ -- original feature modules"]
                LegPrisma["prisma/ -- schema + migrations"]
            end
            subgraph WebApp["web/ -- Next.js 16"]
                direction TB
                WebApp2["app/ -- App Router pages"]
                WebComp["components/ -- shadcn/ui"]
                WebHooks["hooks/ -- custom hooks"]
            end
            subgraph WorkerApp["workers/ -- BullMQ"]
                direction TB
                WorkerProc["src/processors/ -- job handlers"]
            end
        end

        subgraph PkgGroup["packages/"]
            direction LR
            PkgDB["db"]
            PkgContracts["contracts"]
            PkgConfig["config"]
            PkgLogger["logger"]
            PkgObs["observability"]
            PkgDomain["domain"]
            PkgTest["testing"]
        end

        subgraph InfraGroup["infra/"]
            direction LR
            Docker["docker-compose.yml"]
            TF["terraform/"]
        end

        subgraph GHGroup[".github/workflows/"]
            direction LR
            CIYW["ci.yml"]
            DeployStg["deploy-staging.yml"]
            DeployProd["deploy-production.yml"]
        end

        MF["Makefile"]
        Turbo["turbo.json"]
        PNPM["pnpm-workspace.yaml"]
    end
```

### NestJS API Module Structure (`apps/api/src/modules/`)

Each domain module follows the same pattern: `module.ts`, `controller.ts`, `service.ts`, `repository.ts`.

| Module | Responsibility |
|--------|---------------|
| `health` | Liveness and readiness probes (DB + Redis checks) |
| `auth` | Signup, login, logout, token refresh, password reset |
| `users` | Profile management |
| `categories` | Income/expense category CRUD |
| `transactions` | Transaction CRUD with filtering, pagination, search |
| `budgets` | Category-level budget management |
| `recurring` | Recurring transaction rule engine |
| `analytics` | Summary, category breakdown, trend analysis |
| `forecast` | ML-based spending predictions |
| `search` | Keyword, semantic, and hybrid search |
| `loans` | Loan CRUD, payments, amortization, optimizations |
| `gamification` | Streaks, badges, achievements |
| `notifications` | In-app notification management |
| `assistant` | Multi-agent AI orchestration |
| `household` | Family budgeting, invitations, shared goals |
| `education` | Financial learning modules and quizzes |
| `micro-savings` | Round-up, percentage, and fixed-amount savings rules |
| `challenges` | Spending challenges and progress tracking |
| `audit` | Audit log querying |

---

## Security

### Security Architecture

```mermaid
flowchart TB
    subgraph Request["Incoming Request"]
        A["HTTP Request"]
    end

    subgraph SecurityLayers["Security Layers"]
        A --> B["Helmet - Security Headers"]
        B --> C["CORS - Origin Check"]
        C --> D["Rate Limiter - Redis-backed"]
        D --> E["JWT Guard - Access Token Verification"]
        E --> F["Zod Validation - Input Sanitization"]
    end

    subgraph DatabaseSecurity["Database Security"]
        F --> G["Row Level Security - User Isolation"]
        G --> H["Parameterized Queries - SQL Injection Prevention"]
    end

    subgraph AuditLayer["Audit Layer"]
        H --> I["Audit Log - Every mutation recorded"]
        I --> J["Transactional Outbox - Reliable event publishing"]
    end

    J --> K["Secure Response"]
```

### Security Features

| Layer | Technology | Protection |
|-------|------------|------------|
| **Password** | bcrypt (legacy) / Argon2 (new API) | Brute force attacks |
| **Access Token** | JWT (short-lived, httpOnly cookie) | Session hijacking |
| **Refresh Token** | Rotating refresh tokens stored in DB | Token theft (revocable) |
| **Device Sessions** | Per-device session tracking | Unauthorized device access |
| **MFA** | TOTP-ready (mfaEnabled, mfaSecret, backupCodes on User model) | Account takeover |
| **API** | CORS + Helmet + CSP headers | Cross-origin attacks |
| **Rate Limiting** | Redis-backed rate limiter (per user or per IP) | DDoS and brute force |
| **Database** | Row Level Security (RLS) | Data isolation between users |
| **Input Validation** | Zod schemas on every endpoint | Injection and malformed input |
| **Audit Logging** | AuditLog model recording all mutations | Compliance and forensics |
| **Outbox Pattern** | Transactional Outbox for reliable event publishing | Data consistency |
| **Secrets** | AWS Secrets Manager (production) | Credential leakage |
| **Scanning** | Trivy container scanning + npm audit in CI | Known vulnerabilities |

### Security Sequence Flow

```mermaid
sequenceDiagram
    participant Client as Client
    participant Helmet as Helmet
    participant CORS as CORS
    participant Rate as Rate Limiter
    participant JWT as JWT Guard
    participant Zod as Zod Pipe
    participant RLS as PostgreSQL RLS

    Client->>Helmet: HTTP Request
    Helmet->>Helmet: Add Security Headers
    Note over Helmet: X-Content-Type-Options, X-Frame-Options, CSP

    Helmet->>CORS: Forward Request
    CORS->>CORS: Check Origin
    Note over CORS: Allowed origins + Vercel preview URLs

    CORS->>Rate: Forward Request
    Rate->>Rate: Check Request Count
    Note over Rate: 200 req/min per user or IP

    Rate->>JWT: Forward Request
    JWT->>JWT: Verify Access Token
    Note over JWT: Short-lived JWT, httpOnly cookie

    JWT->>Zod: Forward Request
    Zod->>Zod: Validate Input Schema
    Note over Zod: Type safety + sanitization

    Zod->>RLS: Database Query
    RLS->>RLS: Apply Row Policy
    Note over RLS: WHERE user_id = current_user

    RLS-->>Client: Secure Response
```

---

## Testing

### Test Pyramid

```mermaid
flowchart TB
    subgraph Pyramid["Test Strategy"]
        direction TB
        E2E["E2E Tests - Playwright"]
        Load["Load Tests - k6"]
        Integration["Integration Tests - Supertest + Postgres + Redis"]
        Unit["Unit Tests - Jest"]
    end

    Unit --> Integration --> Load --> E2E
```

### Test Types

| Type | Tool | Scope | Location |
|------|------|-------|----------|
| **Unit** | Jest + ts-jest | Services, utilities, domain logic | `apps/*/src/**/*.spec.ts`, `packages/*/src/**/*.spec.ts` |
| **Integration** | Supertest + Jest | Full HTTP request/response with real DB and Redis | `apps/api/test/*.e2e-spec.ts` |
| **E2E** | Playwright | Browser-based user flows | `apps/web/tests/*.spec.ts` |
| **Load** | k6 | Performance and scalability | `k6/load-test.js` |
| **Contract** | OpenAPI spec | API response shape validation | Generated from NestJS Swagger decorators |

### Test Commands

```bash
# Run all tests across the monorepo
make test

# Run API tests only
make test-api

# Run frontend tests only
make test-web

# Run integration tests (requires Postgres + Redis)
make test-integration

# Run E2E tests (Playwright)
make test-e2e

# Run k6 load tests (requires running API)
k6 run k6/load-test.js
```

### CI Test Execution Flow

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant GH as GitHub
    participant Lint as Lint + Typecheck Job
    participant Unit as Unit Test Job
    participant Integ as Integration Test Job
    participant Sec as Security Scan Job
    participant Build as Build + Push Job

    Dev->>GH: Push / PR

    par Parallel Jobs
        GH->>Lint: pnpm turbo lint typecheck
        Lint-->>GH: Pass/Fail
    and
        GH->>Unit: pnpm turbo test
        Unit-->>GH: Pass/Fail
    and
        GH->>Integ: Start Postgres + Redis services
        Integ->>Integ: pnpm turbo test:integration
        Integ-->>GH: Pass/Fail
    and
        GH->>Sec: pnpm audit + Trivy scan
        Sec-->>GH: Pass/Fail
    end

    GH->>GH: All jobs must pass

    alt main or develop branch
        GH->>Build: Docker build + push to ECR
        Build-->>GH: Images pushed
    end
```

---

## CI/CD

### Workflows

The project uses three GitHub Actions workflows:

#### 1. CI (`ci.yml`) -- runs on every push and PR to `main` and `develop`

| Job | Steps |
|-----|-------|
| **Lint and Typecheck** | `pnpm install` -> `pnpm turbo lint typecheck` |
| **Unit Tests** | `pnpm install` -> `pnpm turbo test` |
| **Integration Tests** | Start Postgres 16 + Redis 7 services -> run migrations -> `pnpm turbo test:integration` |
| **Security Scan** | `pnpm audit --audit-level=high` + Trivy filesystem vulnerability scan |
| **Build and Push** | (only on `main`/`develop`) Docker build API + Workers images -> push to Amazon ECR |

#### 2. Deploy Staging (`deploy-staging.yml`) -- auto-triggers on push to `develop`

| Job | Steps |
|-----|-------|
| **Migrate** | Generate Prisma client -> run `prisma migrate deploy` against staging DB |
| **Deploy** | ECS force-new-deployment for API + Workers -> wait for stability -> smoke test |

#### 3. Deploy Production (`deploy-production.yml`) -- manual `workflow_dispatch` trigger

| Job | Steps |
|-----|-------|
| **Validate** | Confirm deployment input == "deploy" + check deploy freeze window (no deploys Fri 3PM - Mon 9AM IST) |
| **Migrate** | Generate Prisma client -> run `prisma migrate deploy` against production DB |
| **Deploy** | Blue/green ECS deployment with circuit breaker (rollback on failure) -> wait for stability -> smoke test health endpoint -> deploy Workers |
| **Notify** | Report deployment result, commit SHA, and actor |

### Deployment Flow

```mermaid
flowchart LR
    subgraph CI["CI Pipeline"]
        Lint["Lint + Typecheck"]
        Test["Unit Tests"]
        Integ["Integration Tests"]
        Sec["Security Scan"]
        Build["Docker Build + ECR Push"]

        Lint --> Build
        Test --> Build
        Integ --> Build
        Sec --> Build
    end

    subgraph Staging["Staging Deploy"]
        MigrateStg["DB Migrate"]
        DeployStg["ECS Deploy"]
        SmokeStg["Smoke Test"]
        MigrateStg --> DeployStg --> SmokeStg
    end

    subgraph Production["Production Deploy"]
        Validate["Validate + Freeze Check"]
        MigrateProd["DB Migrate"]
        BlueGreen["Blue/Green Deploy"]
        SmokeProd["Smoke Test"]
        Notify["Notify Team"]
        Validate --> MigrateProd --> BlueGreen --> SmokeProd --> Notify
    end

    Build -->|"develop branch"| Staging
    Build -->|"manual trigger"| Production
```

---

## Infrastructure

### AWS Reference Architecture

The project includes a complete Terraform-based Infrastructure as Code setup in `infra/terraform/`.

```mermaid
flowchart TB
    subgraph Internet["Internet"]
        Users["Users"]
    end

    subgraph AWS["AWS - ap-south-1"]
        subgraph Edge["Edge"]
            CF["CloudFront CDN"]
            WAF["WAF"]
        end

        subgraph VPC["VPC"]
            subgraph Public["Public Subnets"]
                ALB["Application Load Balancer"]
                NAT["NAT Gateway"]
            end

            subgraph Private["Private Subnets"]
                subgraph ECS["ECS Fargate"]
                    APISvc["API Service"]
                    WorkerSvc["Worker Service"]
                end
                subgraph Data["Data Stores"]
                    RDS["RDS PostgreSQL 16 - Multi-AZ"]
                    ElastiCache["ElastiCache Redis 7"]
                end
            end
        end

        SM["Secrets Manager"]
        CW["CloudWatch"]
        S3["S3"]
        SNS["SNS Alerts"]
    end

    Users --> CF --> WAF --> ALB
    ALB --> APISvc
    APISvc --> RDS
    APISvc --> ElastiCache
    WorkerSvc --> RDS
    WorkerSvc --> ElastiCache
    APISvc --> SM
    APISvc --> CW
    CW --> SNS
    CF --> S3
```

### Terraform Modules

| Module | Resources |
|--------|-----------|
| `modules/networking` | VPC, public/private subnets (3 AZ), NAT gateway, security groups, VPC endpoints |
| `modules/ecs` | ECS cluster, Fargate task definitions, services, ALB, target groups, auto-scaling |
| `modules/rds` | RDS PostgreSQL 16 with Multi-AZ, subnet groups, parameter groups |
| `modules/elasticache` | ElastiCache Redis 7 cluster, subnet groups, parameter groups |
| `modules/s3-cdn` | S3 buckets, CloudFront distribution, WAF web ACL, Origin Access Identity |
| `modules/monitoring` | CloudWatch log groups, metric alarms (CPU, memory, 5xx), dashboards, SNS topics |
| `modules/secrets` | AWS Secrets Manager secrets for DB credentials, JWT secret, API keys |
| `shared/state-bucket` | S3 backend for Terraform state + DynamoDB table for state locking |

### Environments

| Environment | Config Location | Purpose |
|-------------|----------------|---------|
| **dev** | `infra/terraform/environments/dev/` | Development/staging environment |
| **production** | `infra/terraform/environments/production/` | Production environment with stricter settings |

```bash
# Initialize and apply Terraform for dev
cd infra/terraform/environments/dev
terraform init
terraform plan
terraform apply

# For production
cd infra/terraform/environments/production
terraform init
terraform plan
terraform apply
```

---

## Migration Strategy

### Strangler Pattern

The legacy Express.js API (`apps/api-legacy`, port 4001) runs alongside the new NestJS/Fastify API (`apps/api`, port 4002). Traffic is incrementally migrated from legacy to new using a reverse proxy or feature flags, allowing zero-downtime transition.

```mermaid
flowchart TB
    subgraph Phase1["Phase 1 -- Current"]
        direction LR
        Web1["Next.js Web"]
        Legacy1["Legacy Express API - Port 4001"]
        Web1 -->|"100% traffic"| Legacy1
    end

    subgraph Phase2["Phase 2 -- Parallel Run"]
        direction LR
        Web2["Next.js Web"]
        Legacy2["Legacy Express API"]
        New2["NestJS API - Port 4002"]
        Web2 -->|"Existing endpoints"| Legacy2
        Web2 -->|"New + migrated endpoints"| New2
    end

    subgraph Phase3["Phase 3 -- Cutover"]
        direction LR
        Web3["Next.js Web"]
        New3["NestJS API"]
        Web3 -->|"100% traffic"| New3
    end

    Phase1 --> Phase2 --> Phase3
```

### Migration Approach

1. **Phase 1 (Current):** Legacy Express API serves all traffic. New NestJS API is scaffolded with all 20 domain modules, common infrastructure (guards, interceptors, filters, pipes), and OpenAPI documentation.

2. **Phase 2 (Parallel Run):** Both APIs run simultaneously. New features are built exclusively in the NestJS API. Existing endpoints are migrated module-by-module. The frontend switches endpoint-by-endpoint using environment-based API URL configuration or feature flags.

3. **Phase 3 (Cutover):** Once all endpoints are migrated and validated, the legacy API is decommissioned. The `apps/api-legacy` directory is removed from the monorepo.

### What Has Been Migrated

| Component | Status |
|-----------|--------|
| Monorepo structure (pnpm + Turborepo) | Complete |
| Shared packages (db, contracts, config, logger, observability, domain, testing) | Complete |
| NestJS API shell with Fastify, CORS, Helmet, rate limiting, OpenAPI | Complete |
| 20 domain module scaffolds (controller + service + repository) | Complete |
| Common infrastructure (JWT guard, Zod pipe, exception filter, logging interceptor) | Complete |
| Background workers (BullMQ: recurring, notifications, outbox) | Complete |
| CI/CD pipelines (lint, test, build, deploy staging, deploy production) | Complete |
| Terraform IaC (VPC, ECS, RDS, ElastiCache, S3/CDN, monitoring, secrets) | Complete |
| Prisma schema updates (refresh tokens, device sessions, audit logs, outbox events) | Complete |
| Performance indexes migration | Complete |
| k6 load testing script | Complete |

---

## Git Workflow

### Branch Strategy

```mermaid
gitGraph
    commit id: "Initial"
    branch feature/add-budget-alerts
    checkout feature/add-budget-alerts
    commit id: "Add budget logic"
    commit id: "Create alerts"
    commit id: "Add tests"
    checkout main
    merge feature/add-budget-alerts id: "PR #1" tag: "v2.0"
    branch feature/ai-goal-tracking
    checkout feature/ai-goal-tracking
    commit id: "Implement goal agent"
    commit id: "Add affordability"
    checkout main
    merge feature/ai-goal-tracking id: "PR #2"
    branch fix/login-bug
    checkout fix/login-bug
    commit id: "Fix redirect"
    checkout main
    merge fix/login-bug id: "PR #3" tag: "v2.1"
```

### Branch Naming Convention

| Prefix | Purpose | Example |
|--------|---------|---------|
| `feature/` | New features | `feature/dark-mode` |
| `fix/` | Bug fixes | `fix/auth-error` |
| `hotfix/` | Urgent production fixes | `hotfix/security-patch` |
| `refactor/` | Code refactoring | `refactor/api-layer` |
| `docs/` | Documentation | `docs/api-reference` |
| `test/` | Test additions | `test/e2e-coverage` |

### Commit Message Convention

This project enforces **Conventional Commits** via Commitlint + Husky pre-commit hooks:

```
type(scope): description

Examples:
  feat(auth): add password reset functionality
  fix(transactions): resolve pagination bug
  docs(readme): add architecture diagrams
  test(forecast): add unit tests for ML model
  refactor(api): simplify error handling
  chore(deps): update NestJS to v11
```

### Contributing

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes with Conventional Commit messages
4. **Push** to your fork (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

**Guidelines:**
- Follow the existing code style (enforced by Prettier + ESLint via lint-staged)
- Write tests for new features
- Update documentation as needed
- Keep commits atomic and well-described

---

## License

This project is licensed under the MIT License.

---

<p align="center">
  Made with care by the AI Money Tracker Team
</p>
