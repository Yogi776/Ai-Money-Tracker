---
sidebar_position: 5
title: Budgets
---

# Budgets API

Manage category-level spending budgets. All endpoints require authentication.

## List Budgets

**`GET /api/v1/budgets`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `isActive` | boolean | Filter active/inactive budgets |
| `period` | string | Filter by `weekly`, `monthly`, `quarterly`, `yearly` |

### Response (200)

```json
[
  {
    "id": "...",
    "categoryId": "...",
    "category": { "id": "...", "name": "Food", "type": "expense" },
    "amountLimit": 15000.00,
    "period": "monthly",
    "alertAt": 80,
    "isActive": true,
    "spent": 12500.00,
    "percentUsed": 83.3,
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
]
```

---

## Get Budget Summary

Dashboard-oriented budget summary.

**`GET /api/v1/budgets/summary`** | Authenticated

### Response (200)

```json
{
  "totalBudgeted": 50000.00,
  "totalSpent": 38000.00,
  "onTrack": 3,
  "overBudget": 1,
  "budgets": [...]
}
```

---

## Get Budget

**`GET /api/v1/budgets/:id`** | Authenticated

---

## Create Budget

**`POST /api/v1/budgets`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `categoryId` | UUID | Yes | Target category |
| `amountLimit` | number | Yes | Spending limit |
| `period` | string | Yes | `weekly`, `monthly`, `quarterly`, `yearly` |
| `alertAt` | integer | No | Alert threshold % (default: 80) |

### Response (201)

Returns the created budget with spending data.

---

## Update Budget

**`PATCH /api/v1/budgets/:id`** | Authenticated

All fields optional (partial update).

---

## Delete Budget

**`DELETE /api/v1/budgets/:id`** | Authenticated
