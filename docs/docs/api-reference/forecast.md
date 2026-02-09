---
sidebar_position: 8
title: Forecast
---

# Forecast API

ML-based spending prediction and analysis. All endpoints require authentication.

## Generate Forecast

Run the forecasting engine for a target month.

**`POST /api/v1/forecast/run`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `month` | string | Target month in YYYY-MM format |

### Response (200)

```json
{
  "id": "...",
  "periodStart": "2026-02-01",
  "periodEnd": "2026-02-28",
  "method": "ensemble",
  "results": {
    "total": 48000.00,
    "byCategory": [
      { "categoryId": "...", "name": "Food", "predicted": 14000.00, "confidence": 0.85 }
    ],
    "confidence": 0.82
  }
}
```

---

## Get Latest Forecast

**`GET /api/v1/forecast/latest`** | Authenticated

Returns the most recently generated forecast.

---

## Full Analysis

AI-powered comprehensive analysis of spending patterns.

**`GET /api/v1/forecast/analysis`** | Authenticated

---

## Insights

Actionable insights based on forecast data.

**`GET /api/v1/forecast/insights`** | Authenticated

---

## Recommendations

Budget recommendations derived from forecast predictions.

**`GET /api/v1/forecast/recommendations`** | Authenticated

---

## Natural Language Explanation

Human-readable explanation of the forecast.

**`GET /api/v1/forecast/explain`** | Authenticated

---

## Accuracy Check

Compare a past forecast against actual spending.

**`GET /api/v1/forecast/accuracy/:forecastId`** | Authenticated

### Response (200)

```json
{
  "predicted": 45000.00,
  "actual": 48500.00,
  "difference": -3500.00,
  "percentError": 7.22,
  "accuracy": 92.78,
  "categoryAccuracy": [...]
}
```

---

## History

**`GET /api/v1/forecast/history`** | Authenticated

Returns a list of past forecasts.

---

## Seasonality

Analyze seasonal spending patterns.

**`GET /api/v1/forecast/seasonality`** | Authenticated

---

## Anomalies

Detect unusual spending patterns.

**`GET /api/v1/forecast/anomalies`** | Authenticated

---

## Recurring Breakdown

Forecast breakdown based on recurring transactions.

**`GET /api/v1/forecast/recurring`** | Authenticated

---

## Confidence Analysis

Detailed confidence metrics for the forecast.

**`GET /api/v1/forecast/confidence`** | Authenticated

---

## Cache Stats

Monitoring endpoint for forecast cache performance.

**`GET /api/v1/forecast/cache-stats`** | Authenticated
