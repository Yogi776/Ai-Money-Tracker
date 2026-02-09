---
sidebar_position: 2
title: Authentication Flow
---

# Authentication Flow

The frontend uses **cookie-based authentication** with CSRF protection.

## Auth Flow Diagram

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant Frontend as Next.js
    participant API as Express API

    User->>Frontend: Enter email + password
    Frontend->>API: POST /api/v1/auth/login
    API-->>Browser: Set-Cookie: access_token, refresh_token, csrf_token
    API-->>Frontend: { user, accessToken }
    Frontend->>Frontend: Store user in React Query cache
    Frontend->>Frontend: Redirect to /dashboard

    Note over Browser,API: Subsequent requests

    Frontend->>API: GET /api/v1/transactions (cookies auto-sent)
    API->>API: Verify JWT from cookie
    API-->>Frontend: { data: [...] }

    Note over Browser,API: Token expired

    Frontend->>API: Any request
    API-->>Frontend: 401 Unauthorized
    Frontend->>API: POST /api/v1/auth/refresh
    API-->>Browser: New access_token + refresh_token cookies
    Frontend->>API: Retry original request
```

## Cookie Configuration

| Cookie | Type | Purpose |
|--------|------|---------|
| `access_token` | httpOnly, Secure, SameSite=Strict | JWT access token (15 min) |
| `refresh_token` | httpOnly, Secure, SameSite=Strict | Refresh token (7 days) |
| `csrf_token` | SameSite=Strict (readable by JS) | CSRF protection |

## CSRF Protection

For all state-changing requests (POST, PUT, PATCH, DELETE):

1. Read the `csrf_token` cookie value
2. Include it in the `x-csrf-token` request header
3. The API validates the header matches the cookie

```typescript
function getCsrfToken(): string {
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : '';
}
```

## Protected Routes

Dashboard routes are protected by the layout component. If no auth cookie exists, the user is redirected to `/login`.

The API client automatically redirects to `/login` on any 401 response, ensuring expired sessions are handled gracefully.

## Logout

Calling `POST /api/v1/auth/logout` clears all httpOnly cookies server-side. The frontend then clears the React Query cache and redirects to `/login`.
