---
sidebar_position: 4
title: Environment Variables
---

# Environment Variables

Each app has its own `.env` file. Shared packages read from the consuming app's environment.

## Legacy API (`apps/api-legacy/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `4001` | Server port |
| `DATABASE_URL` | Yes | -- | PostgreSQL connection string |
| `REDIS_URL` | No | -- | Redis connection string |
| `JWT_SECRET` | Yes | -- | JWT signing secret (min 32 chars) |
| `JWT_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `REFRESH_TOKEN_SECRET` | Yes | -- | Refresh token signing secret |
| `REFRESH_TOKEN_EXPIRES_IN` | No | `7d` | Refresh token lifetime |
| `OPENAI_API_KEY` | No | -- | OpenAI API key (for AI features) |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | Default AI model |
| `FRONTEND_URL` | No | `http://localhost:3000` | Frontend origin (for CORS) |
| `NODE_ENV` | No | `development` | Environment |

### Example

```bash
PORT=4001
DATABASE_URL=postgresql://user:pass@localhost:5432/money_tracker
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key-at-least-32-characters
REFRESH_TOKEN_SECRET=another-secret-at-least-32-chars
OPENAI_API_KEY=sk-...
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
```

## New API (`apps/api/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `4002` | Server port |
| `DATABASE_URL` | Yes | -- | PostgreSQL connection string |
| `REDIS_URL` | Yes | -- | Redis connection string |
| `JWT_SECRET` | Yes | -- | JWT signing secret |
| `JWT_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `REFRESH_TOKEN_SECRET` | Yes | -- | Refresh token signing secret |
| `OPENAI_API_KEY` | No | -- | OpenAI API key |
| `SENTRY_DSN` | No | -- | Sentry error reporting DSN |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | No | -- | OpenTelemetry collector |
| `RATE_LIMIT_GLOBAL` | No | `200` | Requests per minute |

## Frontend (`apps/web/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | No | `http://localhost:4001` | API base URL |
| `NEXT_PUBLIC_APP_NAME` | No | `AI Money Tracker` | App display name |

## Workers (`apps/workers/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | -- | PostgreSQL connection string |
| `REDIS_URL` | Yes | -- | Redis connection string |
| `SENTRY_DSN` | No | -- | Sentry error reporting DSN |

## Docker Compose (`infra/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_USER` | `money_tracker` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `dev_password` | PostgreSQL password |
| `POSTGRES_DB` | `money_tracker` | Database name |
| `REDIS_PASSWORD` | -- | Redis password (optional for local) |

## Secret Management

- **Local**: `.env` files (git-ignored)
- **CI/CD**: GitHub Actions secrets
- **Production**: AWS Secrets Manager (via Terraform)

:::danger
Never commit `.env` files. The repository includes `.env.example` templates for each app.
:::
