---
sidebar_position: 17
title: Notifications & Reviews
---

# Notifications API

In-app notifications and financial reviews. All endpoints require authentication.

## List Notifications

**`GET /api/v1/notifications`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `limit` | integer | Items per page (default: 20) |
| `offset` | integer | Pagination offset |
| `unreadOnly` | boolean | Filter to unread only |

### Response (200)

```json
{
  "notifications": [
    {
      "id": "...",
      "type": "budget_alert",
      "title": "Budget Warning",
      "body": "You've used 85% of your Food budget",
      "data": { "budgetId": "...", "percentUsed": 85 },
      "isRead": false,
      "createdAt": "2026-01-15T10:00:00.000Z"
    }
  ],
  "total": 25
}
```

### Notification Types

| Type | Description |
|------|-------------|
| `budget_alert` | Budget threshold reached |
| `anomaly` | Unusual spending detected |
| `goal_milestone` | Savings goal milestone |
| `weekly_review` | Weekly review available |
| `monthly_review` | Monthly review available |
| `bill_reminder` | Upcoming bill/recurring transaction |
| `challenge` | Challenge update |
| `tip` | Financial tip |
| `streak` | Streak reminder |
| `low_balance` | Low balance warning |
| `price_hike` | Subscription price increase detected |

---

## Unread Count

**`GET /api/v1/notifications/unread-count`** | Authenticated

```json
{ "count": 5 }
```

---

## Mark as Read

**`PATCH /api/v1/notifications/:id/read`** | Authenticated

---

## Mark All as Read

**`POST /api/v1/notifications/read-all`** | Authenticated

---

# Reviews API

## Weekly Review

**`GET /api/v1/reviews/weekly`** | Authenticated

### Response (200)

```json
{
  "period": { "from": "2026-01-06", "to": "2026-01-12" },
  "totalSpent": 15000.00,
  "previousWeekSpent": 18000.00,
  "changePercent": -16.7,
  "topCategories": [...],
  "insights": ["Your food spending decreased by 20% this week"],
  "budgetPerformance": [...]
}
```

---

## Monthly Review

**`GET /api/v1/reviews/monthly`** | Authenticated

Comprehensive monthly performance with category breakdowns, budget tracking, and year-over-year comparisons.
