---
sidebar_position: 4
title: Database Schema
---

# Database Schema

The database uses **PostgreSQL 16** with **Prisma ORM**. There are **35 models** organized into functional domains. Row Level Security (RLS) ensures per-user data isolation.

## Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Transaction : has
    User ||--o{ Category : has
    User ||--o{ RecurringRule : has
    User ||--o{ AssistantConversation : has
    User ||--o{ Forecast : has
    User ||--o| UserFinancialProfile : has
    User ||--o{ FinancialGoal : has
    User ||--o{ SavedSearch : has
    User ||--o{ CategoryBudget : has
    User ||--o| UserStreak : has
    User ||--o{ UserBadge : has
    User ||--o{ Notification : has
    User ||--o{ DebtAccount : has
    User ||--o{ Challenge : has
    User ||--o{ HouseholdMember : has
    User ||--o{ Loan : has
    User ||--o{ MicroSavingsRule : has
    User ||--o| UserPlan : has
    User ||--o| OnboardingProgress : has
    User ||--o{ RefreshToken : has
    User ||--o{ DeviceSession : has
    User ||--o{ AuditLog : has
    User ||--o{ PasswordResetToken : has
    User ||--o{ UserEducationProgress : has

    Category ||--o{ Transaction : contains
    Category ||--o{ RecurringRule : targets
    Category ||--o{ CategoryBudget : limits

    RecurringRule ||--o{ Transaction : generates

    AssistantConversation ||--o{ AssistantMessage : contains

    Forecast ||--o| ForecastAccuracy : measured_by

    Badge ||--o{ UserBadge : earned_as

    Household ||--o{ HouseholdMember : has
    Household ||--o{ SharedBudget : has
    Household ||--o{ SharedGoal : has
    Household ||--o{ HouseholdInvite : has

    EducationModule ||--o{ UserEducationProgress : tracked_by

    Loan ||--o{ LoanPayment : has
```

## Models by Domain

### User and Auth

#### User
The central model. All data is scoped to a user via foreign keys and RLS policies.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key (auto-generated) |
| email | String | Unique email address |
| passwordHash | String | bcrypt/Argon2 hashed password |
| mfaEnabled | Boolean | Whether MFA is active |
| mfaSecret | String? | TOTP secret for MFA |
| mfaBackupCodes | String[] | MFA recovery codes |
| createdAt | DateTime | Account creation timestamp |
| updatedAt | DateTime | Last modification timestamp |

#### PasswordResetToken

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Foreign key to User |
| token | String | SHA-256 hashed token (unique) |
| expiresAt | DateTime | Token expiration |
| usedAt | DateTime? | When token was used |

#### RefreshToken

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Foreign key to User |
| tokenHash | String | SHA-256 hash of opaque token |
| deviceId | String? | Associated device |
| expiresAt | DateTime | Token expiration |
| revokedAt | DateTime? | When revoked (null = active) |

#### DeviceSession

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Foreign key to User |
| deviceId | String | Unique device identifier |
| deviceName | String? | Human-readable name (e.g., "Chrome on macOS") |
| ipAddress | String? | Last known IP |
| userAgent | String? | Browser user agent |
| lastActiveAt | DateTime | Last activity timestamp |

### Financial Core

#### Transaction

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Owner |
| type | enum | `expense` or `income` |
| amount | Decimal(12,2) | Transaction amount |
| currency | String(3) | ISO currency code (default: INR) |
| occurredAt | DateTime | When the transaction occurred |
| categoryId | UUID | Foreign key to Category |
| merchant | String? | Merchant/vendor name |
| notes | String? | User notes |
| paymentMethod | String? | e.g., "UPI", "Credit Card" |
| transactionMode | enum? | `online` or `offline` |
| platform | String? | e.g., "Amazon", "Swiggy" |
| tags | String[] | User-defined tags |
| recurringRuleId | UUID? | Source recurring rule |

**Indexes**: userId+occurredAt, userId+categoryId, userId+type, userId+merchant, userId+amount, GIN on tags and search_tsv.

#### Category

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Owner |
| name | String | Category name |
| type | enum | `expense` or `income` |
| isSystemDefault | Boolean | Whether system-provided |

**Unique constraint**: userId + name + type.

#### CategoryBudget

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Owner |
| categoryId | UUID | Target category |
| amountLimit | Decimal(12,2) | Budget limit |
| period | enum | `weekly`, `monthly`, `quarterly`, `yearly` |
| alertAt | Int | Alert threshold percentage (default: 80) |
| isActive | Boolean | Whether budget is active |

#### RecurringRule

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Owner |
| name | String | Rule name |
| type | enum | `expense` or `income` |
| amount | Decimal(12,2) | Amount per occurrence |
| categoryId | UUID | Target category |
| frequency | enum | `daily`, `weekly`, `monthly`, `quarterly`, `yearly` |
| interval | Int | e.g., every 2 months (default: 1) |
| dayOfMonth | Int? | 1-31 for monthly rules |
| dayOfWeek | Int? | 0-6 for weekly rules |
| startDate | Date | When rule starts |
| endDate | Date? | When rule ends (null = indefinite) |
| nextRunAt | DateTime | Next scheduled execution |
| isActive | Boolean | Whether rule is active |

### Loans

#### Loan

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| userId | UUID | Owner |
| loanName | String | Display name |
| lenderName | String? | Lender institution |
| loanType | String | `personal`, `home`, `auto`, `education`, `credit_card`, `other` |
| principalAmount | Decimal(14,2) | Original loan amount |
| interestRateAnnual | Decimal(5,2) | Annual interest rate (%) |
| interestType | String | `reducing_balance` or `simple_interest` |
| tenureMonths | Int | Total tenure in months |
| startDate | Date | Loan start date |
| emiDayOfMonth | Int? | EMI due day (1-28) |
| prepaymentAllowed | Boolean | Whether prepayment is allowed |
| status | String | `active` or `closed` |
| deletedAt | DateTime? | Soft delete timestamp |

#### LoanPayment

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| loanId | UUID | Foreign key to Loan |
| paymentDate | Date | When payment was made |
| amount | Decimal(14,2) | Payment amount |
| paymentType | String | `emi`, `prepayment`, or `fee` |
| notes | String? | Payment notes |

### AI and Intelligence

#### AssistantConversation / AssistantMessage

Conversations store chat history with the AI assistant. Messages have a role (`user`, `assistant`, `system`, `tool`) and JSON content.

#### Forecast / ForecastAccuracy

Forecasts store ML-predicted spending for future periods with confidence scores. ForecastAccuracy records actual vs predicted for accuracy tracking.

### Engagement

#### UserStreak
Tracks daily expense logging streaks with freeze, restore, and monthly limits.

#### Badge / UserBadge
Achievement system with requirement-based badges.

#### Challenge
Time-bound spending challenges (no-spend days, category reduction, savings boost).

#### Notification
In-app notifications for budget alerts, streak reminders, reviews, and tips.

### Household

#### Household / HouseholdMember / HouseholdInvite
Multi-member household with owner/admin/member/viewer roles and email-based invitations.

#### SharedBudget / SharedGoal
Collaborative budgets and savings goals at the household level.

### Education and Savings

#### EducationModule / UserEducationProgress
Financial literacy content with quizzes and completion tracking.

#### MicroSavingsRule
Automatic savings rules (round-up, percentage, fixed amount) linked to financial goals.

### System

#### AuditLog
Append-only log recording all mutations with user, action, resource, and metadata.

#### OutboxEvent
Transactional outbox for reliable event publishing (used by BullMQ workers).

#### UserPlan / OnboardingProgress / UserFinancialProfile
Subscription tiers, onboarding state, and user financial preferences.

## Enums

| Enum | Values |
|------|--------|
| TransactionType | `expense`, `income` |
| TransactionMode | `online`, `offline` |
| FrequencyType | `daily`, `weekly`, `monthly`, `quarterly`, `yearly` |
| BudgetPeriod | `weekly`, `monthly`, `quarterly`, `yearly` |
| MessageRole | `user`, `assistant`, `system`, `tool` |
| GoalStatus | `active`, `completed`, `paused`, `cancelled` |

## PostgreSQL Extensions

| Extension | Purpose |
|-----------|---------|
| `pgcrypto` | `gen_random_uuid()` for UUID generation |
| `uuid-ossp` | Additional UUID functions |
| `pg_trgm` | Trigram similarity for fuzzy text search |

## Row Level Security

RLS policies are applied via `infra/init.sql`. Every table with a `user_id` column has a policy:

```sql
CREATE POLICY user_isolation ON transactions
  USING (user_id = current_setting('app.current_user_id')::uuid);
```

The application sets the context before each query using `setRLSContext(userId)` from `@money-tracker/db`.
