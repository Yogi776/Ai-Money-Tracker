---
sidebar_position: 4
title: Shared Packages
---

# Shared Packages

All shared packages live in `packages/` and are published as workspace dependencies using the `@money-tracker/` scope.

## Using Packages

Add a workspace dependency:

```bash
# From an app directory
pnpm add @money-tracker/db --workspace
```

Import in code:

```typescript
import { prisma, withRLSContext } from '@money-tracker/db';
import { CreateTransactionSchema } from '@money-tracker/contracts';
import { createLogger } from '@money-tracker/logger';
```

## Package Details

### `@money-tracker/db`

Prisma client singleton with Row Level Security helpers.

**Key Exports:**

| Export | Description |
|--------|-------------|
| `prisma` | Singleton Prisma Client instance |
| `setRLSContext(userId)` | Set RLS user context for subsequent queries |
| `withRLSContext(userId, fn)` | Execute a function within RLS context |
| `disconnectDatabase()` | Clean shutdown |

**Usage:**

```typescript
import { prisma, withRLSContext } from '@money-tracker/db';

// All queries inside this block are scoped to the user
const transactions = await withRLSContext(userId, async () => {
  return prisma.transaction.findMany({
    where: { type: 'expense' },
    orderBy: { occurredAt: 'desc' },
  });
});
```

### `@money-tracker/contracts`

Shared Zod validation schemas and TypeScript types.

**Key Exports:**

| Export | Description |
|--------|-------------|
| `SignupSchema` | Signup request validation |
| `LoginSchema` | Login request validation |
| `CreateTransactionSchema` | Transaction creation validation |
| `TransactionFilterSchema` | Transaction query filter validation |
| `PaginationSchema` | Cursor pagination parameters |
| `ErrorResponseSchema` | Standard error envelope |

**Usage:**

```typescript
import { CreateTransactionSchema, type CreateTransactionDto } from '@money-tracker/contracts';

// Validate input
const result = CreateTransactionSchema.safeParse(body);
if (!result.success) {
  throw new ValidationError(result.error.flatten());
}
```

### `@money-tracker/config`

Zod-based environment variable validation.

```typescript
import { apiEnvSchema } from '@money-tracker/config';

const env = apiEnvSchema.parse(process.env);
// env.PORT, env.DATABASE_URL, etc. are typed and validated
```

### `@money-tracker/logger`

Pino structured logging with PII redaction.

```typescript
import { createLogger } from '@money-tracker/logger';

const logger = createLogger({ name: 'api', level: 'info' });
logger.info({ userId, action: 'transaction.create' }, 'Transaction created');
// PII fields (email, password, etc.) are automatically redacted
```

### `@money-tracker/observability`

OpenTelemetry tracing and Sentry error reporting.

```typescript
import { initTracing, initSentry } from '@money-tracker/observability';

// Call once at startup
initTracing({ serviceName: 'api' });
initSentry({ dsn: process.env.SENTRY_DSN });
```

### `@money-tracker/domain`

Domain value objects and utilities.

```typescript
import { Money, getCurrentPeriod } from '@money-tracker/domain';

const amount = Money.of(1500, 'INR');
const period = getCurrentPeriod('monthly'); // { start, end }
```

### `@money-tracker/testing`

Test infrastructure shared across all apps.

```typescript
import { createUserFactory, cleanDatabase, createTestToken } from '@money-tracker/testing';

beforeEach(async () => {
  await cleanDatabase();
});

it('creates a user', async () => {
  const user = await createUserFactory();
  const token = createTestToken(user.id);
  // ... test with authenticated user
});
```

## Building Packages

```bash
# Build all packages
pnpm turbo build --filter='./packages/*'

# Build specific package
pnpm --filter @money-tracker/db build
```

Turborepo ensures packages are built in dependency order.
