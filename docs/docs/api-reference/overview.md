---
sidebar_position: 1
title: API Overview
---

# API Reference Overview

The AI Money Tracker exposes a RESTful API under the `/api/v1` prefix. Two API implementations exist during the migration period:

| API | Base URL | Framework | Status |
|-----|----------|-----------|--------|
| Legacy | `http://localhost:4001/api/v1` | Express.js | Production (active) |
| New | `http://localhost:4002/api/v1` | NestJS + Fastify | In development |

Interactive Swagger documentation is available at:
- Legacy: `http://localhost:4001/api/docs`
- New: `http://localhost:4002/api/docs`

## Authentication

All endpoints except signup, login, and health checks require authentication via **JWT access tokens** sent as httpOnly cookies.

### Auth Flow

1. **Login** -- `POST /api/v1/auth/login` returns user data and sets httpOnly cookies (`access_token`, `refresh_token`)
2. **Authenticated requests** -- The browser automatically sends cookies with each request (credentials: include)
3. **Token refresh** -- When the access token expires, call `POST /api/v1/auth/refresh` (the refresh token cookie is sent automatically)
4. **Logout** -- `POST /api/v1/auth/logout` clears all auth cookies

### CSRF Protection

State-changing requests (POST, PUT, PATCH, DELETE) require a CSRF token:
- Read from the `csrf_token` cookie
- Send in the `x-csrf-token` header

## Error Format

All errors follow a consistent envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [
      { "field": "email", "message": "Invalid email format" }
    ],
    "requestId": "req_abc123",
    "timestamp": "2026-01-15T10:30:00.000Z"
  }
}
```

### Common Error Codes

| HTTP Status | Code | Description |
|-------------|------|-------------|
| 400 | `VALIDATION_ERROR` | Request body/params failed validation |
| 401 | `UNAUTHORIZED` | Missing or invalid authentication |
| 401 | `TOKEN_EXPIRED` | Access token has expired |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN` | Authenticated but not authorized |
| 404 | `NOT_FOUND` | Resource does not exist |
| 409 | `CONFLICT` | Resource already exists (e.g., duplicate email) |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

## Pagination

List endpoints support cursor-based pagination:

### Request Parameters

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `cursor` | string | -- | Cursor from previous response |
| `limit` | integer | 20 | Items per page (1-100) |
| `sort` | string | `occurredAt:desc` | Sort field and direction |

### Response Format

```json
{
  "data": [...],
  "pagination": {
    "cursor": "eyJpZCI6IjEyMyJ9",
    "hasMore": true,
    "total": 150
  }
}
```

## Rate Limiting

| Scope | Limit | Window |
|-------|-------|--------|
| Global | 200 requests | 1 minute |
| Auth endpoints | 5 requests | 1 minute |
| AI assistant | 20 requests | 1 minute |

Rate limit headers are included in responses:

```
X-RateLimit-Limit: 200
X-RateLimit-Remaining: 195
X-RateLimit-Reset: 1706000000
```

## Request ID

Every response includes an `X-Request-Id` header for tracing. Include it in bug reports.
