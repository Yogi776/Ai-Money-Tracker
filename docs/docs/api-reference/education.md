---
sidebar_position: 15
title: Education
---

# Education API

Financial literacy modules with quizzes and progress tracking.

## List Modules

**`GET /api/v1/education/modules`** | Public

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `category` | string | `budgeting`, `investing`, `debt`, `savings`, `taxes` |
| `difficulty` | string | `beginner`, `intermediate`, `advanced` |

### Response (200)

```json
[
  {
    "id": "...",
    "slug": "budgeting-basics",
    "title": "Budgeting Basics",
    "description": "Learn the fundamentals of personal budgeting",
    "difficulty": "beginner",
    "category": "budgeting",
    "orderIndex": 1
  }
]
```

---

## Get Module

**`GET /api/v1/education/modules/:slug`** | Public

Returns full module content including lessons, examples, and quizzes.

---

## Get Progress

**`GET /api/v1/education/progress`** | Authenticated

Returns the user's progress across all modules.

---

## Update Progress

Mark a module as completed or submit quiz score.

**`POST /api/v1/education/progress/:moduleId`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `completed` | boolean | Yes |
| `score` | integer | No |
