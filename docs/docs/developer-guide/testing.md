---
sidebar_position: 2
title: Testing
---

# Testing

## Test Pyramid

```mermaid
flowchart TB
    subgraph Pyramid["Test Pyramid"]
        E2E["E2E Tests - Playwright"]
        Integration["Integration Tests - Supertest"]
        Unit["Unit Tests - Jest"]
    end

    E2E -.- |"~20 tests"| Note1["Full browser flows"]
    Integration -.- |"~50 tests"| Note2["API + DB + Redis"]
    Unit -.- |"~200 tests"| Note3["Pure logic, mocked deps"]
```

## Running Tests

```bash
# All tests
make test

# Or directly
pnpm turbo test

# Specific workspace
pnpm --filter @money-tracker/api test
pnpm --filter @money-tracker/web test
pnpm --filter @money-tracker/db test

# Watch mode
pnpm --filter @money-tracker/api test -- --watch

# Coverage
pnpm --filter @money-tracker/api test -- --coverage
```

## Unit Tests

Located alongside source files as `*.spec.ts` or in `__tests__/` directories.

### What to Test
- Service business logic
- Utility functions
- Validation schemas
- Domain value objects

### Example

```typescript
describe('Money value object', () => {
  it('adds two money values', () => {
    const a = Money.of(100, 'INR');
    const b = Money.of(50, 'INR');
    expect(a.add(b).amount).toBe(150);
  });

  it('throws on different currencies', () => {
    const inr = Money.of(100, 'INR');
    const usd = Money.of(50, 'USD');
    expect(() => inr.add(usd)).toThrow('Currency mismatch');
  });
});
```

## Integration Tests

Test the full request lifecycle with real database and Redis.

### Setup

Integration tests use:
- `@money-tracker/testing` package for factories and helpers
- Docker PostgreSQL and Redis (started in CI)
- Per-test database transactions (rolled back after each test)

### Example

```typescript
describe('POST /api/v1/transactions', () => {
  it('creates a transaction', async () => {
    const user = await createTestUser();
    const token = createTestToken(user.id);
    const category = await createTestCategory(user.id);

    const response = await request(app)
      .post('/api/v1/transactions')
      .set('Cookie', `access_token=${token}`)
      .send({
        type: 'expense',
        amount: 500,
        categoryId: category.id,
        occurredAt: new Date().toISOString(),
      })
      .expect(201);

    expect(response.body.amount).toBe(500);
    expect(response.body.categoryId).toBe(category.id);
  });
});
```

## E2E Tests

Browser-based tests using Playwright.

```bash
# Run E2E tests
pnpm --filter @money-tracker/web test:e2e

# With UI mode
pnpm --filter @money-tracker/web test:e2e -- --ui
```

## Load Tests

k6 scripts for performance testing.

```bash
# Run load test
k6 run k6/transactions.js

# With custom VUs
k6 run --vus 50 --duration 60s k6/transactions.js
```

## CI Test Flow

```mermaid
flowchart LR
    Install["Install deps"] --> Build["Build packages"]
    Build --> Lint["Lint + Format"]
    Build --> Types["Typecheck"]
    Build --> Unit["Unit Tests"]
    Build --> Integration["Integration Tests\n(+ Docker services)"]
    Lint --> Gate{All pass?}
    Types --> Gate
    Unit --> Gate
    Integration --> Gate
    Gate -->|Yes| Docker["Build image"]
    Gate -->|No| Fail["Fail pipeline"]
```
