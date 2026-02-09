---
sidebar_position: 3
title: Transactions
---

# Transactions API

All endpoints require authentication. Transactions are scoped to the authenticated user via RLS.

## List Transactions

Get paginated, filtered transactions.

**`GET /api/v1/transactions`** | Authenticated

### Query Parameters

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `type` | string | -- | `expense` or `income` |
| `categoryId` | UUID | -- | Filter by category |
| `merchant` | string | -- | Filter by merchant name |
| `startDate` | ISO datetime | -- | Start of date range |
| `endDate` | ISO datetime | -- | End of date range |
| `minAmount` | number | -- | Minimum amount |
| `maxAmount` | number | -- | Maximum amount |
| `paymentMethod` | string | -- | e.g., "UPI", "Credit Card" |
| `transactionMode` | string | -- | `online` or `offline` |
| `tags` | string[] | -- | Filter by tags |
| `search` | string | -- | Full-text search |
| `cursor` | string | -- | Pagination cursor |
| `limit` | integer | 20 | Items per page (1-100) |
| `sort` | string | `occurredAt:desc` | Sort field:direction |

### Response (200)

```json
{
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "type": "expense",
      "amount": 1500.00,
      "currency": "INR",
      "occurredAt": "2026-01-15T12:30:00.000Z",
      "categoryId": "...",
      "category": { "id": "...", "name": "Food", "type": "expense" },
      "merchant": "Swiggy",
      "notes": "Lunch order",
      "paymentMethod": "UPI",
      "transactionMode": "online",
      "platform": "Swiggy",
      "tags": ["food", "delivery"],
      "createdAt": "2026-01-15T12:31:00.000Z"
    }
  ],
  "pagination": {
    "cursor": "eyJpZCI6IjEyMyJ9",
    "hasMore": true,
    "total": 250
  }
}
```

### Example

```bash
curl "http://localhost:4001/api/v1/transactions?type=expense&limit=10&startDate=2026-01-01T00:00:00Z" \
  -b cookies.txt
```

---

## Get Transaction

**`GET /api/v1/transactions/:id`** | Authenticated

### Response (200)

Returns a single transaction object (same shape as list items).

---

## Create Transaction

**`POST /api/v1/transactions`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | `expense` or `income` |
| `amount` | number | Yes | Positive, max 999,999,999 |
| `currency` | string | No | 3-char ISO code (default: INR) |
| `categoryId` | UUID | Yes | Category ID |
| `merchant` | string | No | Merchant name (max 255) |
| `occurredAt` | ISO datetime | Yes | When it occurred |
| `notes` | string | No | Notes (max 2000) |
| `paymentMethod` | string | No | Payment method (max 50) |
| `transactionMode` | string | No | `online` or `offline` |
| `platform` | string | No | Platform name (max 100) |
| `tags` | string[] | No | Tags (max 10 items, each max 50 chars) |

### Response (201)

Returns the created transaction object.

### Example

```bash
curl -X POST http://localhost:4001/api/v1/transactions \
  -H "Content-Type: application/json" \
  -b cookies.txt \
  -d '{
    "type": "expense",
    "amount": 500,
    "categoryId": "category-uuid",
    "merchant": "Zomato",
    "occurredAt": "2026-01-15T12:00:00Z",
    "paymentMethod": "UPI",
    "tags": ["food"]
  }'
```

---

## Update Transaction

**`PATCH /api/v1/transactions/:id`** | Authenticated

### Request Body

All fields from Create are optional (partial update).

### Response (200)

Returns the updated transaction object.

---

## Delete Transaction

**`DELETE /api/v1/transactions/:id`** | Authenticated

### Response (200)

```json
{ "message": "Transaction deleted" }
```
