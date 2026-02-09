---
sidebar_position: 20
title: Health Checks
---

# Health Check API

Public endpoints for infrastructure monitoring. No authentication required.

## Liveness

Basic liveness check. Returns 200 if the process is running.

**`GET /health/live`** | Public

### Response (200)

```json
{ "status": "ok" }
```

---

## Readiness

Checks database and Redis connectivity. Returns 200 only when all dependencies are available.

**`GET /health/ready`** | Public

### Response (200)

```json
{
  "status": "ok",
  "checks": {
    "database": "ok",
    "redis": "ok"
  }
}
```

### Response (503)

```json
{
  "status": "degraded",
  "checks": {
    "database": "ok",
    "redis": "error"
  }
}
```

These endpoints are used by:
- **ECS health checks** to determine task health
- **Load balancer** target group health checks
- **Monitoring** for uptime tracking
- **CI/CD** smoke tests after deployment
