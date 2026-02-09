---
sidebar_position: 4
title: Transactions
---

# Transaction Management

## Transaction List

The `/transactions` page provides a full-featured transaction table with:

### Filters
- **Date range picker** -- preset ranges (today, this week, this month) or custom
- **Type toggle** -- all, expense, or income
- **Category dropdown** -- multi-select
- **Amount range** -- min/max sliders
- **Merchant search** -- text input
- **Payment method** -- UPI, Credit Card, Cash, etc.
- **Tags** -- tag chips with auto-complete

### Infinite Scroll
Uses cursor-based pagination via TanStack Query's `useInfiniteQuery`. New pages load automatically as the user scrolls.

### Sorting
Sortable columns: date, amount, category, merchant. Default: newest first.

## Add Transaction

The `/add` page provides a form with:

| Field | Component | Validation |
|-------|-----------|------------|
| Type | Toggle (expense/income) | Required |
| Amount | Number input | Required, positive, max 999M |
| Category | Searchable dropdown | Required |
| Merchant | Text input with autocomplete | Optional |
| Date | Date picker | Required |
| Notes | Textarea | Max 2000 chars |
| Payment Method | Select | Optional |
| Mode | Toggle (online/offline) | Optional |
| Platform | Text input | Optional |
| Tags | Tag input with suggestions | Max 10 |

The form uses React Hook Form with Zod validation. On success, the transaction list cache is invalidated.

## Edit Transaction

Clicking a transaction opens it in edit mode with all fields pre-filled. Uses the PATCH endpoint for partial updates.

## Delete Transaction

Requires confirmation via a dialog. Deleting invalidates the transaction list and analytics caches.

## Smart Spend (Conversational)

The `/smart-spend` page offers an alternative to forms -- a chat interface for expense entry:

1. Type "Spent 500 on lunch at Zomato"
2. The AI parses the message and shows a preview
3. Confirm to save the transaction
4. View daily summary and running totals
