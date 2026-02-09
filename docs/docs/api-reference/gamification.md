---
sidebar_position: 16
title: Gamification
---

# Gamification API

Streaks, badges, and achievements. All endpoints require authentication.

## Get Streak

Basic streak information.

**`GET /api/v1/gamification/streak`** | Authenticated

---

## Get Full Streak Status

Extended streak data with expiry, milestones, and freeze status.

**`GET /api/v1/gamification/streak/status`** | Authenticated

### Response (200)

```json
{
  "currentStreak": 15,
  "longestStreak": 42,
  "lastActivityDate": "2026-01-15",
  "totalTransactions": 350,
  "streakFreezeAvailable": 1,
  "expiresIn": "18h 30m",
  "nextMilestone": { "days": 21, "badge": "3-Week Warrior" }
}
```

---

## Freeze Streak

Use a streak freeze to protect against missing a day. One free freeze per week.

**`POST /api/v1/gamification/streak/freeze`** | Authenticated

---

## Restore Streak

Restore a lost streak (within 24 hours, max 5 per month).

**`POST /api/v1/gamification/streak/restore`** | Authenticated

---

## Get User Badges

**`GET /api/v1/gamification/badges`** | Authenticated

Returns badges earned by the user.

---

## Get All Badges

**`GET /api/v1/gamification/badges/all`** | Authenticated

Returns all available badges with requirements and whether the user has earned each one.

---

## Get Stats

Dashboard-oriented gamification stats.

**`GET /api/v1/gamification/stats`** | Authenticated

### Response (200)

```json
{
  "currentStreak": 15,
  "longestStreak": 42,
  "totalBadges": 8,
  "totalTransactions": 350,
  "activeChallenges": 2
}
```
