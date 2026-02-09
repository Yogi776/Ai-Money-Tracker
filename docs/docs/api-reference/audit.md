---
sidebar_position: 21
title: Audit Log
---

# Audit Log API

Query the append-only audit log. Authenticated endpoint (admin-level).

## Query Audit Log

**`GET /api/v1/audit`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `action` | string | Filter by action (e.g., `transaction.create`, `user.login`) |
| `resource` | string | Filter by resource type |
| `startDate` | ISO datetime | Start of date range |
| `endDate` | ISO datetime | End of date range |
| `limit` | integer | Items per page (default: 50) |
| `cursor` | string | Pagination cursor |

### Response (200)

```json
{
  "data": [
    {
      "id": "...",
      "userId": "...",
      "action": "transaction.create",
      "resource": "Transaction:550e8400-...",
      "metadata": {
        "ip": "192.168.1.1",
        "userAgent": "Mozilla/5.0...",
        "changes": {
          "amount": { "new": 1500.00 },
          "category": { "new": "Food" }
        }
      },
      "createdAt": "2026-01-15T12:00:00.000Z"
    }
  ],
  "pagination": {
    "cursor": "...",
    "hasMore": true
  }
}
```

### Tracked Actions

| Action | Description |
|--------|-------------|
| `user.login` | Successful login |
| `user.logout` | Logout |
| `user.password_change` | Password changed |
| `transaction.create` | New transaction |
| `transaction.update` | Transaction modified |
| `transaction.delete` | Transaction deleted |
| `budget.create` | New budget |
| `budget.update` | Budget modified |
| `budget.delete` | Budget deleted |
| `loan.create` | New loan |
| `loan.update` | Loan modified |
| `loan.delete` | Loan soft-deleted |
| `recurring.create` | New recurring rule |
| `recurring.update` | Rule modified |
| `recurring.pause` | Rule paused |
| `recurring.resume` | Rule resumed |
