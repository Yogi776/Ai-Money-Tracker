---
sidebar_position: 9
title: Search
---

# Search API

Search transactions using keyword, semantic, or hybrid modes. All endpoints require authentication.

## Search Transactions

**`GET /api/v1/search`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `q` | string | Search query |
| `mode` | string | `keyword`, `semantic`, or `hybrid` (default: keyword) |
| `type` | string | `expense` or `income` |
| `categoryId` | UUID | Filter by category |
| `startDate` | ISO date | Start of date range |
| `endDate` | ISO date | End of date range |
| `minAmount` | number | Minimum amount |
| `maxAmount` | number | Maximum amount |
| `merchant` | string | Filter by merchant |
| `groupBy` | string | `date`, `category`, or `merchant` |
| `limit` | integer | Max results (default: 20) |

### Response (200)

```json
{
  "results": [
    {
      "id": "...",
      "type": "expense",
      "amount": 1200.00,
      "merchant": "Swiggy",
      "occurredAt": "2026-01-15T12:00:00.000Z",
      "category": { "name": "Food" },
      "relevanceScore": 0.95
    }
  ],
  "total": 15,
  "query": "food delivery last week"
}
```

---

## Search Suggestions

Autocomplete suggestions as the user types.

**`GET /api/v1/search/suggestions`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `q` | string | Partial query (min 2 chars) |

### Response (200)

```json
["food delivery", "food groceries", "food restaurant"]
```

---

## Saved Searches

### List Saved Searches

**`GET /api/v1/search/saved`** | Authenticated

### Create Saved Search

**`POST /api/v1/search/saved`** | Authenticated

| Field | Type | Required |
|-------|------|----------|
| `name` | string | Yes |
| `query` | string | Yes |
| `filters` | object | No |

### Delete Saved Search

**`DELETE /api/v1/search/saved/:id`** | Authenticated
