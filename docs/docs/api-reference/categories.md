---
sidebar_position: 4
title: Categories
---

# Categories API

Manage income and expense categories. All endpoints require authentication.

## List Categories

**`GET /api/v1/categories`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `type` | string | Filter by `expense` or `income` |

### Response (200)

```json
[
  {
    "id": "550e8400-...",
    "name": "Food",
    "type": "expense",
    "isSystemDefault": true,
    "createdAt": "2026-01-01T00:00:00.000Z"
  },
  {
    "id": "660e8400-...",
    "name": "Salary",
    "type": "income",
    "isSystemDefault": true,
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
]
```

### Example

```bash
curl "http://localhost:4001/api/v1/categories?type=expense" -b cookies.txt
```

---

## Get Category

**`GET /api/v1/categories/:id`** | Authenticated

---

## Create Category

**`POST /api/v1/categories`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Category name |
| `type` | string | Yes | `expense` or `income` |

### Response (201)

Returns the created category.

### Errors

| Status | Code | Cause |
|--------|------|-------|
| 409 | `CONFLICT` | Category with same name and type already exists |

---

## Update Category

**`PATCH /api/v1/categories/:id`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `name` | string | No |

---

## Delete Category

**`DELETE /api/v1/categories/:id`** | Authenticated

:::warning
Deleting a category that has transactions will fail. Reassign transactions first.
:::
