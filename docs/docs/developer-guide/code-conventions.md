---
sidebar_position: 3
title: Code Conventions
---

# Code Conventions

## TypeScript

- **Strict mode** enabled across all packages
- **No `any`** -- use `unknown` with type guards
- **Explicit return types** on exported functions
- **Interface over type** for object shapes (unless union/intersection needed)
- **Enum alternatives** -- use `as const` objects or Zod enums

## Naming

| Element | Convention | Example |
|---------|-----------|---------|
| Files | kebab-case | `transaction.service.ts` |
| Classes | PascalCase | `TransactionService` |
| Functions | camelCase | `createTransaction` |
| Constants | UPPER_SNAKE | `MAX_RETRY_COUNT` |
| Types/Interfaces | PascalCase | `CreateTransactionDto` |
| Database columns | snake_case | `created_at` (via Prisma `@map`) |

## File Organization (NestJS Module)

```
apps/api/src/modules/transactions/
├── transactions.module.ts       # Module definition
├── transactions.controller.ts   # Route handlers + Swagger
├── transactions.service.ts      # Business logic
├── transactions.repository.ts   # Data access (Prisma)
├── dto/                         # Request/response shapes
│   ├── create-transaction.dto.ts
│   └── transaction-filter.dto.ts
└── __tests__/
    ├── transactions.service.spec.ts
    └── transactions.controller.spec.ts
```

## Linting and Formatting

### ESLint

Configuration in `.eslintrc.js` at root and per-workspace:

```bash
# Lint all
pnpm turbo lint

# Fix auto-fixable issues
pnpm turbo lint -- --fix
```

### Prettier

Configuration in `.prettierrc`:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2
}
```

```bash
# Format all
pnpm turbo format

# Check formatting
pnpm turbo format:check
```

## Pre-commit Hooks

Husky + lint-staged runs on every commit:

1. **ESLint** on staged `.ts`/`.tsx` files
2. **Prettier** on all staged files
3. **Commitlint** validates commit message format

## Import Order

Enforce consistent import ordering:

```typescript
// 1. Node.js built-ins
import { join } from 'path';

// 2. External packages
import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// 3. Workspace packages
import { prisma } from '@money-tracker/db';
import { CreateTransactionSchema } from '@money-tracker/contracts';

// 4. Relative imports
import { TransactionRepository } from './transactions.repository';
```

## Error Handling

- **Services** throw typed exceptions (e.g., `NotFoundException`, `ConflictException`)
- **Controllers** let the global exception filter handle formatting
- **Never** catch-and-ignore errors silently
- **Always** log errors with context (request ID, user ID)
