---
sidebar_position: 2
title: Authentication
---

# Authentication API

## Sign Up

Create a new user account.

**`POST /api/v1/auth/signup`** | Public

### Request Body

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `email` | string | Yes | Valid email, max 255 chars, lowercased |
| `password` | string | Yes | Min 8 chars, max 128, must contain uppercase + lowercase + digit |

### Response (201)

```json
{
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "createdAt": "2026-01-15T10:00:00.000Z"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### Errors

| Status | Code | Cause |
|--------|------|-------|
| 400 | `VALIDATION_ERROR` | Invalid email or weak password |
| 409 | `CONFLICT` | Email already registered |

### Example

```bash
curl -X POST http://localhost:4001/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "MyP@ss123"}'
```

---

## Login

Authenticate and receive JWT tokens as httpOnly cookies.

**`POST /api/v1/auth/login`** | Public

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `email` | string | Yes |
| `password` | string | Yes |

### Response (200)

```json
{
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "createdAt": "2026-01-15T10:00:00.000Z"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

Sets httpOnly cookies: `access_token`, `refresh_token`, `csrf_token`.

### Errors

| Status | Code | Cause |
|--------|------|-------|
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |

### Example

```bash
curl -X POST http://localhost:4001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email": "user@example.com", "password": "MyP@ss123"}'
```

---

## Get Current User

Get the authenticated user's profile.

**`GET /api/v1/auth/me`** | Authenticated

### Response (200)

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "createdAt": "2026-01-15T10:00:00.000Z"
}
```

### Example

```bash
curl http://localhost:4001/api/v1/auth/me -b cookies.txt
```

---

## Logout

Clear authentication cookies and invalidate the session.

**`POST /api/v1/auth/logout`** | Authenticated

### Response (200)

```json
{ "message": "Logged out successfully" }
```

---

## Refresh Token

Refresh the access token using the refresh token cookie.

**`POST /api/v1/auth/refresh`** | Public (requires refresh_token cookie)

### Response (200)

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 900
}
```

Sets new httpOnly cookies with rotated tokens.

---

## Change Password

Change the authenticated user's password.

**`POST /api/v1/auth/change-password`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `currentPassword` | string | Yes |
| `newPassword` | string | Yes |

---

## Forgot Password

Request a password reset email.

**`POST /api/v1/auth/forgot-password`** | Public

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `email` | string | Yes |

### Response (200)

```json
{ "message": "If an account exists, a reset email has been sent" }
```

---

## Reset Password

Reset password using a token from the reset email.

**`POST /api/v1/auth/reset-password`** | Public

### Request Body

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `token` | string | Yes | Reset token from email |
| `password` | string | Yes | Min 8 chars, uppercase + lowercase + digit |

### Response (200)

```json
{ "message": "Password reset successfully" }
```

### Errors

| Status | Code | Cause |
|--------|------|-------|
| 400 | `INVALID_TOKEN` | Token expired or already used |
