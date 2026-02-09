---
name: Enhanced chart range filters
overview: Add more range presets (5Y, 10Y, 15Y, 20Y) to the chart filter bar, auto-switch to yearly view when a year range is selected, and show per-year detail (principal, interest, total, cumulative) in tooltips for richer analysis.
todos:
  - id: range-presets
    content: Replace ChartRange type and filter bar with dynamic year presets (All, 5Y, 10Y, 15Y, 20Y) that auto-switch to yearly view
    status: completed
  - id: chart-data-filter
    content: Update chartData useMemo to slice yearlyChartData by year count and auto-switch view
    status: completed
  - id: enrich-yearly
    content: Add total outflow and principalPct fields to yearlyChartData
    status: completed
  - id: rich-tooltip
    content: Add custom YearlyTooltip component showing principal, interest, total, principal%, remaining per year
    status: completed
  - id: sync-analytics-chart
    content: Apply chartRange filter to the Yearly Summary Bar chart in Loan Analytics section
    status: in_progress
isProject: false
---

# Enhanced Chart Range Filters with Year-by-Year Detail

## Current State

In [frontend/src/app/(dashboard)/loans/[id]/page.tsx](frontend/src/app/(dashboard)/loans/[id]/page.tsx), the `ChartFilterBar` only offers three range options: **All**, **First 5Y**, **Next 5Y**. When "First 5Y" is picked with monthly view, it shows 60 monthly bars -- too dense to read. The yearly summary bar chart is separate and not connected to the filter.

## Changes

All changes are in a single file: [frontend/src/app/(dashboard)/loans/[id]/page.tsx](frontend/src/app/(dashboard)/loans/[id]/page.tsx)

### 1. Expand range presets and auto-switch to yearly view

Replace the current `ChartRange` type and filter bar with dynamic year-based presets:

- **Range options:** `All`, `5Y`, `10Y`, `15Y`, `20Y` (only show presets that fit within the loan's total years)
- When user clicks any year range preset (5Y, 10Y, etc.), **auto-switch** the view to `yearly` so the chart shows Y1, Y2, Y3... with each year clearly labeled
- User can still toggle back to `monthly` manually if they want month-by-month detail within that range

### 2. Update the `chartData` filter logic (line ~242)

Current slicing logic uses hardcoded `60` / `120` month offsets. Replace with:

```typescript
type ChartRange = 'all' | '5y' | '10y' | '15y' | '20y';

// When a year range is selected, auto-switch to yearly and slice yearlyChartData
const chartData = useMemo(() => {
  const yearCount = range === '5y' ? 5 : range === '10y' ? 10 : range === '15y' ? 15 : range === '20y' ? 20 : Infinity;
  if (chartView === 'yearly' || range !== 'all') {
    return yearlyChartData.slice(0, yearCount === Infinity ? undefined : yearCount);
  }
  return monthlyChartData;
}, ...);
```

### 3. Enrich yearly chart data with more detail

Currently, `yearlyChartData` has `principal`, `interest`, `remaining`, `cumPrincipal`, `cumInterest`, `ratio`. Add two more fields per year that help analysis:

- `total`: principal + interest for that year (total outflow per year)
- `principalPct`: percentage of that year's payment that went to principal (shows the shift over time)

### 4. Add richer Tooltip with per-year breakdown

Replace the basic `Tooltip` with a custom tooltip component that shows, for each year:

- Year label
- Principal paid
- Interest paid
- Total outflow
- Principal % of outflow
- Remaining balance

This gives users the detailed per-year breakdown they need at a glance.

### 5. Update the Yearly Summary Bar chart to respect the range filter

The "Yearly Principal vs Interest" bar chart (Chart C in Loan Analytics) currently shows all years. Apply the same `chartRange` filter so it matches the top charts.