---
sidebar_position: 19
title: Onboarding
---

# Onboarding API

30-day guided onboarding journey. All endpoints require authentication.

## Get Progress

**`GET /api/v1/onboarding/progress`** | Authenticated

### Response (200)

```json
{
  "currentDay": 5,
  "completedSteps": ["add-first-transaction", "set-budget", "explore-dashboard", "connect-recurring"],
  "totalSteps": 30,
  "startedAt": "2026-01-10T00:00:00.000Z"
}
```

---

## Get All Steps

**`GET /api/v1/onboarding/steps`** | Authenticated

---

## Complete Step

**`POST /api/v1/onboarding/complete/:stepId`** | Authenticated

---

## Skip Onboarding

**`POST /api/v1/onboarding/skip`** | Authenticated

---

## Get Privacy Mode

**`GET /api/v1/onboarding/privacy-mode`** | Authenticated

```json
{ "privacyMode": false }
```

---

## Toggle Privacy Mode

**`POST /api/v1/onboarding/privacy-mode`** | Authenticated

Hides sensitive financial data on screen.

---

## Get User Plan

**`GET /api/v1/onboarding/plan`** | Authenticated

Returns the user's subscription tier and feature entitlements.

```json
{
  "tier": "free",
  "features": {
    "maxTransactions": 500,
    "aiAssistant": true,
    "advancedAnalytics": false,
    "householdMembers": 2
  }
}
```
