# AI Money Tracker

India-first expense tracking with recurring schedules, AI insights, and budget controls. Built with Next.js 14, Prisma, and OpenAI tool calling.

## Product Goal
Help Indian users stay on top of daily expenses, EMIs, and subscriptions while getting smart insights and budget alerts.

## Personas
**Business Persona (Primary User)**
- **Name**: Asha, 29, salaried professional in Pune
- **Needs**: Track daily spends, manage EMIs/SIPs, avoid overspending, get quick insights
- **Success**: Monthly budget adherence, fewer surprises, clear next steps

**Technical Persona (Builder/Admin)**
- **Name**: Dev, product engineer
- **Needs**: Secure auth, predictable APIs, auditability, safe AI output
- **Success**: Stable APIs, low operational overhead, auditable flows

## End-to-End Feature Flow
1. **Sign Up / Sign In** via email, Google OAuth, or credentials.
2. **Track Expenses** with categories, payment modes, tags, and refunds.
3. **Set Recurring Schedules** (EMI, rent, subscriptions) with dedupe rules.
4. **Create Budgets** for month and categories with 80/100% alerts.
5. **Ask the AI Assistant** for insights, forecasts, and drafts.
6. **Review Dashboards & Audit** for trends and lineage.

## Flow Diagram (Mermaid)
```mermaid
flowchart TD
    User[User] --> WebApp[Next.js App]
    WebApp --> Auth[NextAuth]

    WebApp --> ExpensesUI[Expenses]
    WebApp --> SchedulesUI[Schedules]
    WebApp --> BudgetsUI[Budgets]
    WebApp --> AssistantUI[AI Assistant]
    WebApp --> DashboardUI[Dashboard]
    WebApp --> AuditUI[Audit Log]

    ExpensesUI --> APIExpenses[API /api/expenses]
    SchedulesUI --> APISchedules[API /api/schedules]
    BudgetsUI --> APIBudgets[API /api/budgets]
    AssistantUI --> APIAI[API /api/ai/chat]
    DashboardUI --> APISummary[API /api/dashboard/summary]

    APISchedules --> Recurrence[Recurrence Engine]
    APIAI --> AITools[AI Tools + MCP Validation]
    APIExpenses --> Audit[Audit Logs]

    APIExpenses --> DB[(PostgreSQL)]
    APISchedules --> DB
    APIBudgets --> DB
    APISummary --> DB
    AITools --> DB
```

## Solution Architecture Diagram (Mermaid)
```mermaid
flowchart LR
    Client[Web & Mobile PWA] --> NextApp[Next.js App Router]
    NextApp --> Auth[NextAuth]
    NextApp --> APIRoutes[API Routes]

    APIRoutes --> Expenses[Expenses Service]
    APIRoutes --> Schedules[Schedules Service]
    APIRoutes --> Budgets[Budgets Service]
    APIRoutes --> Dashboard[Dashboard Aggregates]
    APIRoutes --> AIChat[AI Chat Service]
    APIRoutes --> Payments[Payments Service]

    Schedules --> Recurrence[Recurrence Engine]
    AIChat --> Tools[AI Tools + MCP Validation]

    Expenses --> Prisma[Prisma ORM]
    Schedules --> Prisma
    Budgets --> Prisma
    Dashboard --> Prisma
    AIChat --> Prisma
    Payments --> Prisma

    Prisma --> DB[(PostgreSQL)]
    Payments --> Razorpay[Razorpay]
    AIChat --> OpenAI[OpenAI API]
```

## Features
### Core
- Expense tracking with tags, payment modes, refunds, and search filters
- Recurring schedules (daily → yearly) with dedupe rules
- Budget setup and alerts (80%/100%)
- Dashboards with trends, category breakdown, and payment mode analysis
- AI assistant for analysis, forecasts, drafts, and anomaly detection

### India-First
- INR formatting and locale defaults
- Fiscal year analysis (Apr–Mar)
- Indian default categories (EMI, LIC, SIP, etc.)
- UPI-first payment mode
- Hindi label support in categories

### Platform
- Workspace-based data isolation
- Rate limiting on API routes
- Audit trail for manual, AI, schedule, and system events
- Subscription plans with feature limits (Razorpay)

## AI Assistant Capabilities
- Spend summary, category breakdown, and trends
- Budget vs actual, alerts, and suggested budgets
- Forecasts and anomaly detection
- Recurring pattern detection and duplicate checks
- Refund, EMI, and investment summaries

## Tech Stack
- **Frontend**: Next.js 14 (App Router), React, TypeScript, TailwindCSS, shadcn/ui
- **State/Data**: React Query, Zod
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: NextAuth (Google, Email, Credentials)
- **AI**: OpenAI tool calling + MCP validated mode
- **Payments**: Razorpay subscriptions
- **Charts**: Recharts
- **Dates**: date-fns

## Architecture Notes
- **Recurrence Engine**: `getNextOccurrence` supports daily → yearly with edge cases.
- **AI Tools**: Spend, budgets, trends, anomalies, refunds, and more.
- **Audit & Lineage**: Stored in DB; audit UI currently shows mock data.
- **Workspaces**: Expenses/budgets/schedules scoped to active workspace.
- **Subscriptions**: Feature usage tracked per workspace/month.

## API Endpoints (Selected)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/expenses` | GET/POST | Expense list + create |
| `/api/expenses/[id]` | GET/PUT/DELETE | Expense detail |
| `/api/schedules` | GET/POST | Recurring schedules |
| `/api/schedules/[id]/run` | POST | Run schedule now |
| `/api/budgets` | GET/POST | Budgets |
| `/api/dashboard/summary` | GET | Dashboard aggregates |
| `/api/ai/chat` | POST | AI assistant |
| `/api/categories` | GET/POST | Categories |
| `/api/payments/subscription` | GET/DELETE | Subscription status/cancel |

## Quick Start
### Prerequisites
- Node.js 18+
- PostgreSQL database (or use Neon/Supabase)
- OpenAI API key

### Installation
```bash
# Clone the repository
git clone <repository-url>
cd ai-money-tracker

# Install dependencies
npm install

# Copy environment variables
cp env.example .env

# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Seed with 2 years of mock data
npm run db:seed

# Start development server
npm run dev
```

## Environment Variables
```env
# Database
DATABASE_URL="postgresql://..."

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-with-openssl-rand-base64-32"

# Google OAuth (optional)
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."

# Email (magic link)
EMAIL_SERVER_HOST="smtp.gmail.com"
EMAIL_SERVER_PORT="587"
EMAIL_SERVER_USER="..."
EMAIL_SERVER_PASSWORD="..."
EMAIL_FROM="noreply@example.com"

# OpenAI
OPENAI_API_KEY="sk-..."
OPENAI_MODEL="gpt-4-turbo-preview"

# Inngest (optional, background jobs)
INNGEST_EVENT_KEY="..."
INNGEST_SIGNING_KEY="..."
```

## Project Structure
```
src/
├── app/
│   ├── (app)/                    # Protected app routes
│   │   ├── dashboard/            # Dashboard
│   │   ├── expenses/             # Expense management
│   │   ├── schedules/            # Recurring schedules
│   │   ├── budgets/              # Budget management
│   │   ├── assistant/            # AI chat interface
│   │   ├── audit/                # Audit log viewer
│   │   └── settings/             # User settings
│   ├── api/                      # API routes
│   │   ├── auth/                 # NextAuth handlers
│   │   ├── expenses/             # Expense CRUD
│   │   ├── schedules/            # Schedule management
│   │   ├── budgets/              # Budget endpoints
│   │   ├── dashboard/            # Dashboard aggregations
│   │   ├── ai/chat/              # AI chat endpoint
│   │   └── payments/             # Subscription APIs
│   ├── auth/                     # Auth pages
│   └── page.tsx                  # Landing page
├── components/
│   ├── ui/                       # shadcn/ui components
│   ├── app-sidebar.tsx           # App navigation
│   └── providers.tsx             # Context providers
├── lib/
│   ├── ai/                       # AI tools & system prompt
│   ├── payments/                 # Razorpay + plan logic
│   ├── validations/              # Zod schemas
│   ├── auth.ts                   # NextAuth config
│   ├── db.ts                     # Prisma client
│   ├── recurrence.ts             # Recurrence algorithm
│   └── utils.ts                  # Utility functions
└── types/
    └── index.ts                  # TypeScript types
```

## Mock Data
The seed script generates ~2 years of realistic Indian expenses and edge cases.

## Deployment
### Vercel (Web)
```bash
vercel deploy
```

### Database (Neon/Supabase)
1. Create a PostgreSQL database
2. Add connection string to `DATABASE_URL`
3. Run `npm run db:push`

### Inngest (Background Jobs)
1. Sign up at inngest.com
2. Add `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`
3. Deploy and sync functions

## Testing
```bash
# Run tests
npm run test

# Run tests with coverage
npm run test:run
```

## Scripts
| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema to database |
| `npm run db:seed` | Seed mock data |
| `npm run db:studio` | Open Prisma Studio |
| `npm run test` | Run tests |

## License
MIT
