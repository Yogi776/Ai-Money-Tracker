---
sidebar_position: 11
title: Smart Chat
---

# Smart Chat API

Conversational expense tracking -- add expenses by chatting in natural language. All endpoints require authentication.

## Send Message

The main conversational endpoint. Send natural language and the system parses expenses, confirms, and logs them.

**`POST /api/v1/chat`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `message` | string | Yes |

### Response (200)

```json
{
  "reply": "Got it! I've logged 500 for groceries.",
  "transactions": [
    { "amount": 500, "category": "Groceries", "merchant": null }
  ],
  "suggestions": ["Add another expense", "Show today's summary", "Set a budget"]
}
```

### Example Messages

- "Spent 500 on groceries"
- "Paid 1200 for Uber today"
- "Salary credit 85000"
- "200 chai, 500 lunch, 150 auto"

---

## Daily Summary

Get today's expense summary.

**`GET /api/v1/chat/daily`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `date` | ISO date | Date to summarize (default: today) |

### Response (200)

```json
{
  "date": "2026-01-15",
  "total": 2350.00,
  "transactions": [
    { "amount": 500, "category": "Food", "merchant": "Swiggy", "time": "12:30" },
    { "amount": 1850, "category": "Shopping", "merchant": "Amazon", "time": "15:45" }
  ],
  "categoryBreakdown": [
    { "name": "Food", "total": 500 },
    { "name": "Shopping", "total": 1850 }
  ]
}
```

---

## Conversation State

**`GET /api/v1/chat/state`** | Authenticated

Returns the current state of the conversational flow (awaiting confirmation, category selection, etc.).

---

## Suggested Categories

**`GET /api/v1/chat/categories`** | Authenticated

Returns categories ranked by usage frequency for smart suggestions.

---

## Daily Analytics

Dashboard analytics for the Smart Spend view.

**`GET /api/v1/chat/analytics`** | Authenticated

---

## Greeting

Context-aware greeting based on time of day and recent activity.

**`GET /api/v1/chat/greeting`** | Authenticated

---

## Reset Conversation

Force-reset the conversation state.

**`POST /api/v1/chat/reset`** | Authenticated
