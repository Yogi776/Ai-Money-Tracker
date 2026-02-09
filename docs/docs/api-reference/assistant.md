---
sidebar_position: 10
title: AI Assistant
---

# AI Assistant API

Multi-agent AI system for financial queries. All endpoints require authentication.

## Architecture

The assistant uses an orchestrator pattern with 9+ specialized agents:

| Agent | Capability |
|-------|-----------|
| Data Analyst | SQL queries, aggregations, trends |
| Cost Saving | Identify savings opportunities |
| Cost Optimizer | Budget planning, action items |
| Forecast | ML-based predictions |
| Goal | Goal tracking, affordability |
| Scenario | What-if simulations |
| Advisor | Financial health assessment |
| Benchmark | Industry spending comparisons |
| Finance Assistant | Response formatting |

---

## List Conversations

**`GET /api/v1/assistant/conversations`** | Authenticated

### Response (200)

```json
[
  {
    "id": "...",
    "title": "Monthly spending analysis",
    "createdAt": "2026-01-15T10:00:00.000Z",
    "updatedAt": "2026-01-15T10:05:00.000Z"
  }
]
```

---

## Create Conversation

**`POST /api/v1/assistant/conversations`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `title` | string | No |

---

## Get Messages

**`GET /api/v1/assistant/conversations/:id/messages`** | Authenticated

### Response (200)

```json
[
  {
    "id": "...",
    "role": "user",
    "content": "How much did I spend on food this month?",
    "createdAt": "2026-01-15T10:01:00.000Z"
  },
  {
    "id": "...",
    "role": "assistant",
    "content": {
      "text": "You spent 12,500 on food this month...",
      "data": { "total": 12500, "breakdown": [...] },
      "suggestions": ["Show me a trend", "Compare with last month"]
    },
    "createdAt": "2026-01-15T10:01:05.000Z"
  }
]
```

---

## Send Message

**`POST /api/v1/assistant/conversations/:id/message`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `content` | string | Yes | User message |
| `model` | string | No | AI model (default: gpt-4o-mini) |

### Available Models

**`GET /api/v1/assistant/models`** | Authenticated

Returns: `gpt-4o-mini`, `gpt-4o`, `gpt-4-turbo`, `gpt-3.5-turbo`

---

## Delete Conversation

**`DELETE /api/v1/assistant/conversations/:id`** | Authenticated

---

## Delete All Conversations

**`DELETE /api/v1/assistant/conversations/all`** | Authenticated

---

## Admin Analyze

Analyze conversation flow using the Admin Agent (admin endpoint).

**`POST /api/v1/assistant/admin/analyze`** | Authenticated
