---
sidebar_position: 2
title: CI/CD Pipelines
---

# CI/CD Pipelines

Three GitHub Actions workflows handle the full lifecycle.

## 1. Continuous Integration (`ci.yml`)

Runs on every push and pull request to `main` and `develop`.

```mermaid
flowchart LR
    subgraph Parallel["Parallel Jobs"]
        Lint["Lint & Format"]
        Types["Typecheck"]
        Unit["Unit Tests"]
        Integ["Integration Tests"]
        Security["Security Scan"]
    end

    subgraph Sequential["Sequential"]
        Build["Docker Build"]
        Push["Push to ECR"]
    end

    Parallel --> Build --> Push
```

### Jobs

| Job | Steps | Services |
|-----|-------|----------|
| **Lint** | `pnpm turbo lint`, `pnpm turbo format:check` | -- |
| **Typecheck** | `pnpm turbo typecheck` | -- |
| **Unit Tests** | `pnpm turbo test` | -- |
| **Integration Tests** | Test against real DB and Redis | PostgreSQL, Redis (Docker) |
| **Security** | `npm audit`, Trivy container scan | -- |
| **Build** | Multi-stage Docker build | -- |
| **Push** | Tag and push to ECR | AWS credentials |

### Integration Test Services

```yaml
services:
  postgres:
    image: postgres:16-alpine
    env:
      POSTGRES_DB: money_tracker_test
      POSTGRES_USER: test
      POSTGRES_PASSWORD: test
  redis:
    image: redis:7-alpine
```

---

## 2. Staging Deploy (`deploy-staging.yml`)

Auto-triggers on push to `develop` branch.

### Steps

1. **Build** Docker image and push to ECR
2. **Migrate** database (expand phase)
3. **Deploy** via `aws ecs update-service --force-new-deployment`
4. **Wait** for service stability
5. **Smoke test** health endpoints

---

## 3. Production Deploy (`deploy-production.yml`)

Manual trigger via `workflow_dispatch` with deploy freeze check.

```mermaid
flowchart TB
    Trigger["Manual Trigger"] --> FreezeCheck{"Deploy Freeze?"}
    FreezeCheck -->|"Yes"| Abort["Abort"]
    FreezeCheck -->|"No"| Build["Build & Push Image"]
    Build --> Migrate["DB Migration (Expand)"]
    Migrate --> Deploy["Blue/Green Deploy"]
    Deploy --> Wait["Wait for Stability"]
    Wait --> Smoke["Smoke Tests"]
    Smoke --> Notify["Slack/SNS Notification"]
```

### Blue/Green Deploy

Uses ECS deployment circuit breaker:

```yaml
deployment_configuration:
  deployment_circuit_breaker:
    enable: true
    rollback: true
  maximum_percent: 200
  minimum_healthy_percent: 100
```

This ensures:
- New tasks start alongside existing ones
- If new tasks fail health checks, automatic rollback
- Zero downtime during deployment
- No manual intervention required for rollbacks

### Smoke Tests

After deployment, the pipeline verifies:
- Liveness endpoint returns 200
- Readiness endpoint returns 200 (DB + Redis connected)
- Response time under threshold
