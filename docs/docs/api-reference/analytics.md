---
sidebar_position: 7
title: Analytics
---

# Analytics API

Read-only endpoints for financial summaries and analysis. All endpoints require authentication.

## Summary

Get income/expense summary for a time period.

**`GET /api/v1/analytics/summary`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `period` | string | `this_month`, `last_month`, `this_quarter`, `this_year`, `custom` |
| `from` | ISO date | Start date (required for custom) |
| `to` | ISO date | End date (required for custom) |

### Response (200)

```json
{
  "totalIncome": 85000.00,
  "totalExpense": 52000.00,
  "netSavings": 33000.00,
  "savingsRate": 38.8,
  "transactionCount": 45,
  "period": { "from": "2026-01-01", "to": "2026-01-31" }
}
```

---

## Category Breakdown

**`GET /api/v1/analytics/categories`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `from` | ISO date | Start date |
| `to` | ISO date | End date |
| `type` | string | `expense` or `income` |

### Response (200)

```json
[
  {
    "categoryId": "...",
    "categoryName": "Food",
    "total": 12500.00,
    "percentage": 24.0,
    "transactionCount": 18
  },
  {
    "categoryId": "...",
    "categoryName": "Transport",
    "total": 8000.00,
    "percentage": 15.4,
    "transactionCount": 12
  }
]
```

---

## Trends

Get spending trends over time.

**`GET /api/v1/analytics/trends`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `interval` | string | `daily`, `weekly`, `monthly` |
| `from` | ISO date | Start date |
| `to` | ISO date | End date |

### Response (200)

```json
[
  { "date": "2026-01-01", "income": 0, "expense": 2500.00 },
  { "date": "2026-01-02", "income": 0, "expense": 1800.00 },
  { "date": "2026-01-03", "income": 85000.00, "expense": 500.00 }
]
```

---

## Top Merchants

Get top spending merchants.

**`GET /api/v1/analytics/top-merchants`** | Authenticated

### Query Parameters

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `limit` | integer | 10 | Number of merchants |
| `from` | ISO date | -- | Start date |
| `to` | ISO date | -- | End date |

### Response (200)

```json
[
  { "merchant": "Swiggy", "total": 8500.00, "transactionCount": 12 },
  { "merchant": "Amazon", "total": 6200.00, "transactionCount": 5 }
]
```
