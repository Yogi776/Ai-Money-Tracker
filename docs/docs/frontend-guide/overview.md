---
sidebar_position: 1
title: Frontend Overview
---

# Frontend Overview

The frontend is a **Next.js 16** application using the **App Router**, located at `apps/web/`. It connects to the Express API at `http://localhost:4001` by default.

## Tech Stack

| Technology | Purpose |
|------------|---------|
| Next.js 16 (App Router) | Framework with server/client components |
| React 18 | UI rendering |
| TanStack Query v5 | Server state, caching, mutations |
| Tailwind CSS 3 | Utility-first styling |
| shadcn/ui (Radix) | Accessible component primitives |
| React Hook Form + Zod | Form state + validation |
| Recharts | Charts and data visualization |
| date-fns | Date formatting and manipulation |

## Page Structure

```
apps/web/src/app/
├── layout.tsx                 # Root layout (providers, theme)
├── page.tsx                   # Landing / redirect
├── globals.css                # Global styles
├── (auth)/
│   ├── login/page.tsx         # Login page
│   └── signup/page.tsx        # Signup page
├── (dashboard)/
│   ├── layout.tsx             # Dashboard layout (sidebar, topbar)
│   ├── dashboard/page.tsx     # Main dashboard
│   ├── transactions/page.tsx  # Transaction list
│   ├── add/page.tsx           # Add transaction
│   ├── analytics/page.tsx     # Charts and analysis
│   ├── budgets/page.tsx       # Budget management
│   ├── recurring/page.tsx     # Recurring rules
│   ├── search/page.tsx        # Advanced search
│   ├── assistant/page.tsx     # AI assistant
│   ├── smart-spend/page.tsx   # Conversational tracker
│   ├── loans/page.tsx         # Loan tracker
│   ├── forecast/page.tsx      # Spending forecast
│   ├── challenges/page.tsx    # Financial challenges
│   ├── education/page.tsx     # Learning modules
│   ├── household/page.tsx     # Family budgets
│   ├── settings/page.tsx      # User settings
│   └── profile/page.tsx       # User profile
```

## API Integration

All API calls go through a centralized HTTP client at `apps/web/src/lib/api.ts`:

```typescript
// Simplified API client
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';

async function fetchAPI(endpoint: string, options?: RequestInit) {
  const response = await fetch(`${API_BASE}/api/v1${endpoint}`, {
    credentials: 'include', // Send httpOnly cookies
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': getCsrfToken(),
      ...options?.headers,
    },
    ...options,
  });

  if (response.status === 401) {
    window.location.href = '/login';
  }

  return response.json();
}
```

## Data Fetching

TanStack Query hooks provide caching, deduplication, and background refetching:

```typescript
// Example: useTransactions hook
export function useTransactions(filters: TransactionFilter) {
  return useInfiniteQuery({
    queryKey: ['transactions', filters],
    queryFn: ({ pageParam }) =>
      fetchAPI(`/transactions?cursor=${pageParam}&${serialize(filters)}`),
    getNextPageParam: (last) => last.pagination.cursor,
  });
}
```

## Component Architecture

```
apps/web/src/components/
├── ui/                     # shadcn/ui base components (button, card, dialog, etc.)
├── dashboard/              # Dashboard-specific widgets
├── smart-spend/            # Conversational expense tracker
├── search/                 # Search interface
├── analytics/              # Chart components
├── providers/              # Context providers (auth, theme, query)
└── shared/                 # Shared components (loading, error boundary)
```
