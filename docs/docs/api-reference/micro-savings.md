---
sidebar_position: 18
title: Micro-Savings
---

# Micro-Savings API

Automatic savings rules that trigger on transactions. All endpoints require authentication.

## List Rules

**`GET /api/v1/micro-savings`** | Authenticated

### Response (200)

```json
[
  {
    "id": "...",
    "type": "round_up",
    "roundTo": 100,
    "isActive": true,
    "totalSaved": 2350.00,
    "createdAt": "2026-01-01T00:00:00.000Z"
  },
  {
    "id": "...",
    "type": "percentage",
    "percentage": 5.00,
    "goalId": "...",
    "isActive": true,
    "totalSaved": 4250.00,
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
]
```

---

## Create Rule

**`POST /api/v1/micro-savings`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | `round_up`, `percentage`, or `fixed` |
| `roundTo` | integer | For round_up | Round to 10, 50, or 100 |
| `percentage` | number | For percentage | Savings percentage (e.g., 5.00) |
| `fixedAmount` | number | For fixed | Fixed amount per transaction |
| `goalId` | UUID | No | Link to a financial goal |

### Rule Types

| Type | Behavior | Example |
|------|----------|---------|
| `round_up` | Round each expense up and save the difference | 73 expense, round to 100, save 27 |
| `percentage` | Save X% of each transaction | 1000 expense at 5%, save 50 |
| `fixed` | Save a fixed amount on each transaction | Save 10 on every transaction |

---

## Toggle Rule

**`PATCH /api/v1/micro-savings/:id/toggle`** | Authenticated

Activates or deactivates the rule.

---

## Delete Rule

**`DELETE /api/v1/micro-savings/:id`** | Authenticated
