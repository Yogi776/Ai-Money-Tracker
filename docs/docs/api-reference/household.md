---
sidebar_position: 14
title: Household
---

# Household API

Family/household budgeting with shared budgets and goals. All endpoints require authentication.

## Get Household

**`GET /api/v1/household`** | Authenticated

Returns the user's household with members, budgets, and goals.

---

## Create Household

**`POST /api/v1/household`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `name` | string | Yes |

The creator automatically becomes the `owner`.

---

## Invite Member

**`POST /api/v1/household/:householdId/invite`** | Authenticated (owner/admin)

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | Invitee email |
| `role` | string | No | `admin`, `member`, `viewer` (default: member) |

Sends an email invitation with a token that expires in 7 days.

---

## Accept Invitation

**`POST /api/v1/household/accept-invite`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `token` | string | Yes |

---

## Remove Member

**`DELETE /api/v1/household/:householdId/members/:memberId`** | Authenticated (owner/admin)

---

## Create Shared Budget

**`POST /api/v1/household/:householdId/budgets`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `name` | string | Yes |
| `amountLimit` | number | Yes |
| `period` | string | Yes |

---

## Create Shared Goal

**`POST /api/v1/household/:householdId/goals`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `name` | string | Yes |
| `targetAmount` | number | Yes |
| `deadline` | date | No |

---

## Contribute to Goal

**`POST /api/v1/household/:householdId/goals/:goalId/contribute`** | Authenticated

### Request Body

| Field | Type | Required |
|-------|------|----------|
| `amount` | number | Yes |

### Roles

| Role | Permissions |
|------|------------|
| `owner` | Full control, delete household, manage all members |
| `admin` | Invite/remove members, manage budgets and goals |
| `member` | View, contribute to goals, participate in budgets |
| `viewer` | Read-only access |
