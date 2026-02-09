---
sidebar_position: 13
title: Challenges
---

# Challenges API

Create and track financial challenges. All endpoints require authentication.

## List Challenges

**`GET /api/v1/challenges`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `status` | string | `active`, `completed`, `failed`, `cancelled` |

---

## Get Suggested Challenges

Pre-built challenge templates based on spending patterns.

**`GET /api/v1/challenges/suggestions`** | Authenticated

---

## Get Challenge

**`GET /api/v1/challenges/:id`** | Authenticated

---

## Create Challenge

**`POST /api/v1/challenges`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | `no_spend`, `reduce_category`, `savings_boost`, `custom` |
| `title` | string | Yes | Challenge title |
| `description` | string | No | Description |
| `targetAmount` | number | No | Target amount |
| `categoryId` | UUID | No | Category (for reduce_category type) |
| `startDate` | date | Yes | Start date |
| `endDate` | date | Yes | End date |

---

## Cancel Challenge

**`POST /api/v1/challenges/:id/cancel`** | Authenticated

---

## Evaluate Challenges

Manually trigger challenge evaluation (checks progress against targets).

**`POST /api/v1/challenges/evaluate`** | Authenticated
