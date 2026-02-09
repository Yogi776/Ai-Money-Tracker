---
sidebar_position: 6
title: Recurring Transactions
---

# Recurring Transactions API

Manage automated recurring transaction rules. All endpoints require authentication.

## List Rules

**`GET /api/v1/recurring`** | Authenticated

### Response (200)

```json
[
  {
    "id": "...",
    "name": "Netflix Subscription",
    "type": "expense",
    "amount": 649.00,
    "currency": "INR",
    "categoryId": "...",
    "category": { "name": "Entertainment" },
    "merchant": "Netflix",
    "frequency": "monthly",
    "interval": 1,
    "dayOfMonth": 15,
    "startDate": "2026-01-15",
    "nextRunAt": "2026-02-15T00:00:00.000Z",
    "isActive": true
  }
]
```

---

## Get Rule

**`GET /api/v1/recurring/:id`** | Authenticated

---

## Create Rule

**`POST /api/v1/recurring`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Rule display name |
| `type` | string | Yes | `expense` or `income` |
| `amount` | number | Yes | Amount per occurrence |
| `categoryId` | UUID | Yes | Target category |
| `merchant` | string | No | Merchant name |
| `notes` | string | No | Notes |
| `tags` | string[] | No | Tags |
| `frequency` | string | Yes | `daily`, `weekly`, `monthly`, `quarterly`, `yearly` |
| `interval` | integer | No | e.g., every 2 months (default: 1) |
| `dayOfMonth` | integer | No | 1-31 (for monthly rules) |
| `dayOfWeek` | integer | No | 0-6 (for weekly; 0=Sunday) |
| `startDate` | date | Yes | Rule start date |
| `endDate` | date | No | Rule end date (null = indefinite) |

---

## Update Rule

**`PATCH /api/v1/recurring/:id`** | Authenticated

---

## Delete Rule

**`DELETE /api/v1/recurring/:id`** | Authenticated

---

## Pause Rule

**`POST /api/v1/recurring/:id/pause`** | Authenticated

Sets `isActive` to false. No new transactions will be generated.

---

## Resume Rule

**`POST /api/v1/recurring/:id/resume`** | Authenticated

Sets `isActive` to true and recalculates `nextRunAt`.

---

## Trigger Processing

Manually trigger processing of all due recurring rules.

**`POST /api/v1/recurring/run-due`** | Authenticated

### Response (200)

```json
{
  "processed": 3,
  "created": 3,
  "errors": 0
}
```

---

## Scheduler Status

**`GET /api/v1/recurring/scheduler/status`** | Authenticated

Returns the status of the recurring transaction scheduler including registered jobs and their cron schedules.
