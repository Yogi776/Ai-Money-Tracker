---
sidebar_position: 12
title: Loans
---

# Loans API

Comprehensive loan tracking with EMI calculations, amortization schedules, and optimization scenarios. All endpoints require authentication.

## List Loans

**`GET /api/v1/loans`** | Authenticated

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `status` | string | `active` or `closed` |
| `loanType` | string | `personal`, `home`, `auto`, `education`, `credit_card`, `other` |

### Response (200)

```json
[
  {
    "id": "...",
    "loanName": "Home Loan",
    "lenderName": "HDFC Bank",
    "loanType": "home",
    "principalAmount": 5000000.00,
    "interestRateAnnual": 8.50,
    "interestType": "reducing_balance",
    "tenureMonths": 240,
    "startDate": "2024-01-01",
    "status": "active"
  }
]
```

---

## Get Loan Detail

Returns full loan dashboard: KPIs, amortization schedule, and payment history.

**`GET /api/v1/loans/:id`** | Authenticated

### Response (200)

```json
{
  "loan": { "...loan fields..." },
  "dashboard": {
    "emi": 43391.00,
    "totalPayable": 10413840.00,
    "totalInterest": 5413840.00,
    "paidToDate": 1085000.00,
    "remainingBalance": 4750000.00,
    "progressPercent": 5.0,
    "estimatedCloseDate": "2044-01-01"
  },
  "schedule": [
    {
      "month": 1,
      "emi": 43391.00,
      "principal": 8016.00,
      "interest": 35375.00,
      "balance": 4991984.00
    }
  ],
  "payments": [...]
}
```

---

## Create Loan

**`POST /api/v1/loans`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `loanName` | string | Yes | Display name |
| `lenderName` | string | No | Lender name |
| `loanType` | string | Yes | Loan type |
| `principalAmount` | number | Yes | Loan principal |
| `interestRateAnnual` | number | Yes | Annual interest % |
| `interestType` | string | Yes | `reducing_balance` or `simple_interest` |
| `tenureMonths` | integer | Yes | Total months |
| `startDate` | date | Yes | Start date |
| `emiDayOfMonth` | integer | No | EMI day (1-28) |
| `prepaymentAllowed` | boolean | No | Default: true |
| `prepaymentPenaltyPercent` | number | No | Penalty % |
| `notes` | string | No | Notes |

---

## Update Loan

**`PUT /api/v1/loans/:id`** | Authenticated

---

## Delete Loan (Soft)

**`DELETE /api/v1/loans/:id`** | Authenticated

Sets `deletedAt` timestamp. Loan data is preserved.

---

## List Payments

**`GET /api/v1/loans/:id/payments`** | Authenticated

---

## Add Payment

**`POST /api/v1/loans/:id/payments`** | Authenticated

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `paymentDate` | date | Yes | Payment date |
| `amount` | number | Yes | Payment amount |
| `paymentType` | string | Yes | `emi`, `prepayment`, or `fee` |
| `notes` | string | No | Notes |

---

## Delete Payment

**`DELETE /api/v1/loans/:id/payments/:pid`** | Authenticated

---

## Optimization Recommendations

Get loan optimization scenarios ranked by savings.

**`GET /api/v1/loans/:id/recommendations`** | Authenticated

### Response (200)

```json
{
  "scenarios": [
    {
      "type": "extra_monthly",
      "extraAmount": 5000,
      "newTenureMonths": 180,
      "interestSaved": 1200000.00,
      "timeSavedMonths": 60
    },
    {
      "type": "lump_sum",
      "amount": 500000,
      "newTenureMonths": 195,
      "interestSaved": 800000.00
    }
  ],
  "bestOption": {
    "type": "extra_monthly",
    "explanation": "Adding 5,000/month to your EMI saves 12 lakh in interest and closes the loan 5 years early."
  },
  "tips": [
    "Consider increasing EMI by your annual increment percentage",
    "Use annual bonuses for lump-sum prepayments"
  ]
}
```
