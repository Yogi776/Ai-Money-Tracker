---
sidebar_position: 3
title: Dashboard
---

# Dashboard

The main dashboard provides a comprehensive financial overview at a glance.

## Dashboard Widgets

### Welcome Banner
Personalized greeting with streak count and daily summary.

### Quick Stats Cards
| Stat | Description |
|------|-------------|
| Total Income | Current month income |
| Total Expenses | Current month expenses |
| Net Savings | Income minus expenses |
| Savings Rate | Percentage saved |

### Recent Transactions
Lists the 5 most recent transactions with category icons, amounts, and relative timestamps.

### Budget Progress
Visual progress bars for each active category budget showing:
- Budget name and category
- Amount spent vs. limit
- Color-coded status (green/yellow/red)
- Percentage indicator

### Spending Chart
Interactive Recharts visualization:
- **Line chart**: Daily expense trend for the current month
- **Pie chart**: Category-level expense breakdown
- Toggle between chart types

### Streak Widget
Current streak count with fire emoji, longest streak, and freeze availability.

### Quick Actions
- Add expense
- View all transactions
- AI assistant
- Smart chat

## Data Loading

Dashboard data is fetched using parallel React Query hooks:

```typescript
// All queries fire simultaneously
const summary = useAnalyticsSummary({ period: 'this_month' });
const transactions = useRecentTransactions({ limit: 5 });
const budgets = useBudgetSummary();
const streak = useStreak();
```

Each widget has independent loading states and error boundaries, so partial failures don't break the entire dashboard.
