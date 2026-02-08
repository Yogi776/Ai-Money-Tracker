<p align="center">
  <img src="https://img.shields.io/badge/AI-Powered-blueviolet?style=for-the-badge&logo=openai" alt="AI Powered"/>
  <img src="https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js"/>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs" alt="Next.js"/>
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL"/>
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"/>
</p>

<h1 align="center">💰 AI Money Tracker</h1>

<p align="center">
  <strong>A production-ready personal finance platform with multi-agent AI, loan optimization, and family budgeting</strong>
</p>

<p align="center">
  Smart Tracking • AI Insights • Loan Optimizer • Forecasting • Family Budgets • Financial Education
</p>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [AI Multi-Agent System](#-ai-multi-agent-system)
- [Data Flow](#-data-flow)
- [Features](#-features)
- [Quick Start](#-quick-start)
- [API Reference](#-api-reference)
- [Project Structure](#-project-structure)
- [Security](#-security)
- [Testing](#-testing)

---

## 🎯 Overview

AI Money Tracker is a full-stack personal finance platform that goes far beyond simple expense tracking. It features a **multi-agent AI system** for personalized insights, a **comprehensive loan optimizer**, **family/household budgeting**, **financial education**, **gamification**, and **smart conversational expense logging** -- all in one application.

```mermaid
flowchart TB
    subgraph App["💰 AI MONEY TRACKER"]
        direction TB
        
        subgraph Core["Core Features"]
            direction LR
            A["📊 Smart Tracker"]
            B["🤖 AI Assistant"]
            C["📈 Analytics"]
            D["🎯 Budgets"]
        end
        
        subgraph Financial["Financial Tools"]
            direction LR
            E["🏦 Loan Tracker"]
            F["💳 Recurring"]
            G["📅 Reviews"]
            H["🔍 Smart Search"]
        end
        
        subgraph Engage["Engagement"]
            direction LR
            I["🏆 Challenges"]
            J["🔥 Gamification"]
            K["📚 Education"]
            L["👨‍👩‍👧‍👦 Family"]
        end
        
        subgraph Utility["Utility"]
            direction LR
            M["💰 Micro-Savings"]
            N["🔔 Notifications"]
            O["🚀 Onboarding"]
            P["⚡ Forecasting"]
        end
        
        Core --> Financial
        Core --> Engage
        Financial --> Utility
    end
    
    style App fill:#f8f9fa
    style Core fill:#e3f2fd
    style Financial fill:#e8f5e9
    style Engage fill:#fff3e0
    style Utility fill:#fce4ec
```

---

## 🏗 Architecture

### High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["🖥️ CLIENT LAYER"]
        direction TB
        subgraph NextJS["Next.js 16 (App Router)"]
            direction LR
            Pages["📄 Pages<br/>(App Dir)"]
            Components["🧩 Components<br/>(shadcn/ui)"]
            Hooks["🪝 Hooks<br/>(Custom)"]
            Query["📊 TanStack Query<br/>(Data Fetch)"]
        end
    end

    subgraph API["⚙️ API LAYER"]
        direction TB
        subgraph Express["Express.js + TypeScript"]
            direction TB
            subgraph Middleware["Middleware Stack"]
                direction LR
                Helmet["🪖 Helmet"]
                CORS["🌐 CORS"]
                RateLimit["⏱️ Rate Limit"]
                Auth["🔐 Auth JWT"]
                Context["📋 Context"]
                Helmet --> CORS --> RateLimit --> Auth --> Context
            end
            subgraph Modules["Feature Modules"]
                direction LR
                AuthMod["Auth"]
                TransMod["Transactions"]
                AnalyticsMod["Analytics"]
                ForecastMod["Forecast"]
                AssistantMod["Assistant"]
                RecurringMod["Recurring"]
                CategoriesMod["Categories"]
                BudgetsMod["Budgets"]
                SearchMod["Search"]
                GamificationMod["Gamification"]
                LoansMod["Loans"]
                ChallengesMod["Challenges"]
                HouseholdMod["Household"]
                EducationMod["Education"]
                NotificationsMod["Notifications"]
                ChatMod["Smart Chat"]
                MicroSavingsMod["MicroSavings"]
            end
        end
    end

    subgraph Data["🗄️ DATA LAYER"]
        direction LR
        subgraph PostgreSQL["PostgreSQL 16"]
            direction TB
            Tables["📋 Tables<br/>Users, Transactions<br/>Categories, Budgets<br/>Forecasts, Loans<br/>Challenges, Households"]
            Extensions["🔌 Extensions<br/>pgvector, pg_trgm<br/>pgcrypto, uuid-ossp"]
        end
        subgraph Redis["Redis"]
            Cache["📦 Cache<br/>Sessions<br/>Rate Limits<br/>Forecasts"]
        end
        subgraph OpenAI["OpenAI API"]
            AI["🤖 AI<br/>GPT-4<br/>Embeddings<br/>Functions"]
        end
    end

    Client -->|"HTTP/REST"| API
    API -->|"Prisma ORM"| Data

    style Client fill:#e3f2fd
    style API fill:#fff3e0
    style Data fill:#e8f5e9
```

### Architecture Sequence Flow

```mermaid
sequenceDiagram
    participant User as User
    participant Next as Next.js<br/>Frontend
    participant Express as Express<br/>Backend
    participant Prisma as Prisma<br/>ORM
    participant PG as PostgreSQL
    participant Redis as Redis
    participant OpenAI as OpenAI

    User->>Next: User Action
    Next->>Express: HTTP Request
    
    Express->>Express: Helmet Security
    Express->>Express: CORS Check
    Express->>Express: Rate Limit Check
    Express->>Express: JWT Validation
    
    alt Database Query
        Express->>Prisma: Query Data
        Prisma->>PG: SQL Query
        PG-->>Prisma: Results
        Prisma-->>Express: Data
    end
    
    alt Cache Operation
        Express->>Redis: Get/Set Cache
        Redis-->>Express: Cached Data
    end
    
    alt AI Operation
        Express->>OpenAI: AI Request
        OpenAI-->>Express: AI Response
    end
    
    Express-->>Next: HTTP Response
    Next-->>User: UI Update
```

---

## 🛠 Tech Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| **Next.js 16** | React framework with App Router (Turbopack) |
| **React 19** | UI library with concurrent features |
| **TypeScript** | Type-safe JavaScript |
| **TanStack Query** | Server state management & caching |
| **Tailwind CSS** | Utility-first styling |
| **shadcn/ui** | Accessible UI components |
| **Recharts** | Data visualization |
| **React Hook Form** | Form management |
| **Zod** | Schema validation |

### Backend
| Technology | Purpose |
|------------|---------|
| **Node.js 20+** | JavaScript runtime |
| **Express.js** | Web framework |
| **TypeScript** | Type-safe JavaScript |
| **Prisma** | ORM & database toolkit |
| **PostgreSQL 16** | Primary database |
| **Redis** | Caching & rate limiting |
| **JWT** | Authentication tokens |
| **Pino** | Structured logging |
| **node-cron** | Task scheduling |

### AI & ML
| Technology | Purpose |
|------------|---------|
| **OpenAI GPT-4** | Natural language processing |
| **pgvector** | Vector similarity search |
| **Custom Agents** | Specialized financial AI |

### DevOps
| Technology | Purpose |
|------------|---------|
| **Docker** | Containerization |
| **GitHub Actions** | CI/CD pipeline |
| **Jest** | Unit testing |
| **Playwright** | E2E testing |
| **ESLint/Prettier** | Code quality |

---

## 🤖 AI Multi-Agent System

The AI Assistant uses a sophisticated **multi-agent orchestration pattern** where specialized agents handle different types of financial queries.

### Agent Architecture

```mermaid
flowchart TB
    subgraph Orchestrator["🤖 AI ASSISTANT ORCHESTRATOR"]
        direction TB
        
        subgraph Classifier["Intent Classifier"]
            IC1["Keyword Scoring"]
            IC2["Entity Extraction"]
            IC3["Multi-intent Detection"]
        end
        
        Router["🔀 Agent Router"]
        
        Classifier --> Router
        
        subgraph Agents1["Specialized Agents (Row 1)"]
            direction LR
            DA["📊 Data Analyst<br/>• SQL Query<br/>• Aggregations<br/>• Trends"]
            CS["💰 Cost Saving<br/>• Spending Analysis<br/>• Find Savings"]
            CO["📋 Cost Optimizer<br/>• Budget Planning<br/>• Action Items"]
            FA["🔮 Forecast<br/>• ML Predictions<br/>• Trend Analysis"]
            GA["🎯 Goal Agent<br/>• Goal Tracking<br/>• Affordability"]
        end
        
        subgraph Agents2["Specialized Agents (Row 2)"]
            direction LR
            SA["🔄 Scenario<br/>• What-if Simulate<br/>• Impact Analysis"]
            AA["💼 Advisor<br/>• Health Score<br/>• Personal Advice"]
            BA["📈 Benchmark<br/>• Compare Spending<br/>• Industry Data"]
            FAssist["💬 Finance Assistant<br/>• Response Format<br/>• NL Output"]
        end
        
        Router --> Agents1
        Router --> Agents2
    end
    
    style Orchestrator fill:#f5f5f5
    style Classifier fill:#e3f2fd
    style Router fill:#fff3e0
    style Agents1 fill:#e8f5e9
    style Agents2 fill:#e8f5e9
```

### Agent Capabilities

| Agent | Capabilities | Example Queries |
|-------|--------------|-----------------|
| **Data Analyst** | SQL queries, aggregations, trend analysis | "How much did I spend last month?" |
| **Cost Saving** | Identify savings opportunities | "Where can I cut expenses?" |
| **Cost Optimizer** | Create actionable budget plans | "Create a budget plan for me" |
| **Forecast** | ML-based spending predictions | "What will I spend next month?" |
| **Goal** | Goal tracking, affordability checks | "Can I afford a ₹50,000 purchase?" |
| **Scenario** | What-if simulations | "What if I reduce dining by 20%?" |
| **Advisor** | Financial health assessment | "Give me financial advice" |
| **Benchmark** | Industry comparisons | "Am I spending too much on food?" |
| **Finance Assistant** | Format responses, generate insights | Natural language responses |

### Query Processing Flow

```mermaid
sequenceDiagram
    participant User as User
    participant Input as Natural Language<br/>Input
    participant IC as Intent<br/>Classifier
    participant Router as Agent<br/>Router
    participant Agent as Specialized<br/>Agent
    participant DB as Database
    participant Format as Response<br/>Formatter

    User->>Input: "How much did I spend on food?"
    Input->>IC: Process Query
    
    IC->>IC: Extract Entities
    Note over IC: • Category: food<br/>• Timeframe: last month<br/>• Intent: data_query
    
    IC->>Router: Classified Intent
    Router->>Router: Select Best Agent
    Router->>Agent: Route to Data Analyst
    
    Agent->>DB: Execute SQL Query
    DB-->>Agent: Query Results
    
    Agent->>Agent: Analyze Data
    Agent->>Format: Raw Results + Insights
    
    Format->>Format: Generate NL Response
    Format-->>User: "You spent ₹12,500 on food..."
```

### Multi-Agent Orchestration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant O as Orchestrator
    participant IC as Intent<br/>Classifier
    participant DA as Data<br/>Analyst
    participant FA as Forecast<br/>Agent
    participant CS as Cost<br/>Saving
    participant FM as Finance<br/>Assistant

    U->>O: "Analyze my spending and suggest savings"
    O->>IC: Classify Intent
    
    IC->>IC: Detect Multi-Intent
    Note over IC: Intents: data_query + savings
    
    IC-->>O: Multiple Intents Detected
    
    par Parallel Agent Execution
        O->>DA: Get Spending Data
        DA-->>O: Spending Breakdown
    and
        O->>FA: Get Forecast
        FA-->>O: Next Month Prediction
    and
        O->>CS: Find Savings
        CS-->>O: Savings Opportunities
    end
    
    O->>FM: Combine Results
    FM->>FM: Format Response
    FM-->>U: Comprehensive Analysis
```

---

## 🔄 Data Flow

### Transaction Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as 👤 User
    participant F as ⚛️ Frontend<br/>(Next.js)
    participant B as 🖥️ Backend<br/>(Express)
    participant D as 🗄️ Database<br/>(PostgreSQL)
    participant R as 📦 Redis<br/>(Cache)

    U->>F: Add Expense
    activate F
    F->>B: POST /api/v1/transactions
    activate B
    
    B->>B: Validate JWT Cookie
    B->>B: Validate Input (Zod)
    
    B->>D: INSERT Transaction
    activate D
    D->>D: Generate Search Vector
    D->>D: Create Embedding (pgvector)
    D-->>B: Transaction Created
    deactivate D
    
    B->>R: Invalidate Cache
    B-->>F: 201 Created + Transaction
    deactivate B
    
    F->>F: Update TanStack Query Cache
    F-->>U: ✅ UI Updated
    deactivate F
```

#### Transaction Create Flow (Detailed)

```mermaid
flowchart TB
    subgraph Client["🖥️ Client Side"]
        A["👤 User Action"] --> B["📝 Form Input"]
        B --> C["✅ Client Validation"]
        C --> D["🚀 API Request"]
    end
    
    subgraph Server["⚙️ Server Side"]
        D --> E["🔐 Auth Middleware"]
        E --> F["📋 Zod Validation"]
        F --> G["🏗️ Service Layer"]
        G --> H["💾 Prisma ORM"]
    end
    
    subgraph Database["🗄️ Database"]
        H --> I["📊 Insert Record"]
        I --> J["🔍 Generate tsvector"]
        J --> K["🧠 Store Embedding"]
    end
    
    subgraph Response["📤 Response"]
        K --> L["✅ Return Data"]
        L --> M["🔄 Invalidate Cache"]
        M --> N["📱 Update UI"]
    end
    
    style A fill:#e3f2fd
    style N fill:#c8e6c9
```

---

### Authentication Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as 👤 User
    participant F as ⚛️ Frontend
    participant B as 🖥️ Backend
    participant D as 🗄️ Database

    rect rgb(232, 245, 233)
        Note over U,D: 🔐 Login Flow
        U->>F: Enter Credentials
        F->>B: POST /api/v1/auth/login
        B->>D: Find User by Email
        D-->>B: User Record
        B->>B: Compare Password (bcrypt)
        B->>B: Generate JWT Token
        B-->>F: Set httpOnly Cookie + User Data
        F-->>U: ✅ Redirect to Dashboard
    end

    rect rgb(227, 242, 253)
        Note over U,D: 🔄 Authenticated Request
        U->>F: Access Protected Page
        F->>B: GET /api/v1/transactions<br/>(Cookie Auto-sent)
        B->>B: Verify JWT from Cookie
        B->>B: Extract userId
        B->>D: Query with RLS (userId)
        D-->>B: User's Data Only
        B-->>F: Protected Resource
        F-->>U: 📊 Display Data
    end

    rect rgb(255, 243, 224)
        Note over U,D: 🚪 Logout Flow
        U->>F: Click Logout
        F->>B: POST /api/v1/auth/logout
        B->>B: Clear Cookie
        B-->>F: 200 OK
        F-->>U: Redirect to Login
    end
```

#### Security Architecture

```mermaid
flowchart TB
    subgraph Request["📨 Incoming Request"]
        A["🌐 HTTP Request"]
    end
    
    subgraph Security["🛡️ Security Layers"]
        A --> B["🪖 Helmet<br/>Security Headers"]
        B --> C["🌍 CORS<br/>Origin Check"]
        C --> D["⏱️ Rate Limiter<br/>Redis-backed"]
        D --> E["🔐 JWT Verification<br/>httpOnly Cookie"]
        E --> F["📋 Zod Validation<br/>Input Sanitization"]
    end
    
    subgraph Database["🗄️ Database Security"]
        F --> G["🔒 Row Level Security<br/>User Isolation"]
        G --> H["🛡️ Parameterized Queries<br/>SQL Injection Prevention"]
    end
    
    subgraph Response["📤 Response"]
        H --> I["✅ Secure Response"]
    end
    
    style A fill:#ffcdd2
    style I fill:#c8e6c9
    
    B -.->|"X-Content-Type-Options"| B
    C -.->|"localhost:3000 only"| C
    D -.->|"100 req/15min"| D
    E -.->|"bcrypt cost 12"| E
```

#### Security Features

| Layer | Technology | Protection |
|-------|------------|------------|
| **Password** | bcrypt (cost 12) | Brute force attacks |
| **Session** | JWT + httpOnly Cookie | XSS attacks |
| **API** | CORS + Helmet | Cross-origin attacks |
| **Rate** | Redis Rate Limiter | DDoS attacks |
| **Database** | Row Level Security | Data isolation |
| **Input** | Zod Schemas | Injection attacks |

---

### Forecast Generation Flow

```mermaid
flowchart TB
    subgraph Input["📥 Input"]
        A["🗣️ User Query<br/>'Forecast next month'"]
    end
    
    subgraph DataCollection["📊 Data Collection"]
        A --> B["📅 Fetch Historical<br/>Transactions"]
        B --> C["🏷️ Group by<br/>Category"]
        C --> D["📈 Calculate<br/>Aggregates"]
    end
    
    subgraph Analysis["🔍 Pattern Analysis"]
        D --> E["📆 Seasonality<br/>Detection"]
        D --> F["📉 Trend<br/>Analysis"]
        D --> G["⚠️ Anomaly<br/>Detection"]
        D --> H["🔄 Recurring<br/>Transactions"]
    end
    
    subgraph MLModels["🤖 ML Models"]
        E --> I["Moving Average"]
        F --> I
        G --> I
        H --> I
        I --> J["Weighted Ensemble"]
        J --> K["Confidence<br/>Calculation"]
    end
    
    subgraph Output["📤 Output"]
        K --> L["💾 Cache Results<br/>(Redis)"]
        L --> M["📊 Generate<br/>Recommendations"]
        M --> N["📈 Return<br/>Forecast"]
    end
    
    style A fill:#e3f2fd
    style N fill:#c8e6c9
```

#### Forecast Pipeline (Sequence)

```mermaid
sequenceDiagram
    autonumber
    participant U as 👤 User
    participant A as 🤖 AI Assistant
    participant F as 📊 Forecast Agent
    participant D as 🗄️ Database
    participant C as 📦 Cache

    U->>A: "What will I spend next month?"
    A->>A: Classify Intent → forecast
    A->>F: Request Forecast
    
    F->>C: Check Cache
    alt Cache Hit
        C-->>F: Return Cached Forecast
    else Cache Miss
        F->>D: Fetch 6-month History
        D-->>F: Transaction Data
        
        F->>F: Analyze Patterns
        Note over F: • Seasonality<br/>• Trends<br/>• Anomalies
        
        F->>F: Apply ML Models
        Note over F: • Moving Avg<br/>• Ensemble<br/>• Confidence
        
        F->>F: Generate Recommendations
        F->>C: Store in Cache (TTL: 1hr)
    end
    
    F-->>A: Forecast Results
    A->>A: Format Response
    A-->>U: 📈 "You'll likely spend ₹45,000..."
```

#### Forecast Confidence Levels

| Factor | Weight |
|--------|--------|
| Historical Data Quality | 30% |
| Pattern Consistency | 25% |
| Recurring Transactions | 20% |
| Seasonality Match | 15% |
| Anomaly Absence | 10% |

---

### API Request Lifecycle

```mermaid
flowchart LR
    subgraph Client
        A["📱 Frontend"]
    end
    
    subgraph Gateway["API Gateway"]
        B["🚦 Rate Limit"]
        C["🔐 Auth"]
        D["✅ Validate"]
    end
    
    subgraph Business["Business Logic"]
        E["📋 Controller"]
        F["⚙️ Service"]
    end
    
    subgraph Data["Data Layer"]
        G["🔄 Prisma"]
        H["🗄️ PostgreSQL"]
        I["📦 Redis"]
    end
    
    A --> B --> C --> D --> E --> F
    F --> G --> H
    F --> I
    H --> F --> E --> A
    
    style A fill:#e3f2fd
    style H fill:#fff3e0
    style I fill:#fce4ec
```

---

### Real-time Data Sync

```mermaid
sequenceDiagram
    participant U1 as 👤 User (Tab 1)
    participant U2 as 👤 User (Tab 2)
    participant F as ⚛️ Frontend
    participant Q as 📊 TanStack Query
    participant B as 🖥️ Backend

    U1->>F: Add Transaction
    F->>B: POST /transactions
    B-->>F: Success
    F->>Q: Invalidate ['transactions']
    Q->>Q: Mark Stale
    
    Note over Q: Automatic Refetch
    
    Q->>B: GET /transactions
    B-->>Q: Fresh Data
    Q-->>U1: ✅ Updated View
    Q-->>U2: ✅ Updated View
    
    Note over U1,U2: Both tabs show<br/>same fresh data
```

---

## ✨ Features

### Smart Tracker (AI-Powered Expense Logging)
- **Conversational Expense Entry** - Type expenses in natural language ("spent 500 on groceries")
- **Auto-Categorization** - AI assigns the correct category automatically
- **Multi-Category Selection** - Log multiple expenses in one message
- **Daily Summary Table** - Structured table view of today's spending
- **Spending Analytics Charts** - Visual breakdown by category with interactive charts
- **Quick Replies** - One-tap suggestions for common actions

### Dashboard & Analytics
- **Income/Expense Overview** - Total income, expenses, net savings, savings rate
- **Category Breakdowns** - Pie and bar charts by spending category
- **Trend Analysis** - Day-of-week analysis, monthly trends
- **Period Comparison** - Month-over-month, quarter-over-quarter comparison
- **Custom Date Ranges** - Filter by this month, last month, quarterly, yearly, or custom

### Transaction Management
- **Full CRUD** - Add, edit, delete income and expense transactions
- **Rich Filters** - Filter by type, category, date range, amount, payment method, platform, transaction mode
- **Pagination** - Efficient browsing of transaction history
- **On-the-Fly Categories** - Create new categories directly while adding transactions

### Budget Management
- **Category-Level Budgets** - Set spending limits per category
- **Flexible Periods** - Weekly, monthly, quarterly, or yearly budget cycles
- **Progress Tracking** - Real-time progress bars showing budget utilization
- **Over-Budget Alerts** - Notifications when spending approaches or exceeds limits
- **Summary Stats** - Total budgeted, total spent, on-track count, over-budget count

### Recurring Transactions
- **Automated Scheduling** - Auto-generate transactions on schedule
- **Multiple Frequencies** - Daily, weekly, monthly, quarterly, yearly
- **Pause / Resume** - Temporarily disable recurring rules
- **Upcoming Preview** - See what transactions are coming next

### Loan Tracker
- **6 Loan Types** - Personal, home, auto, education, credit card, other
- **EMI Calculator** - Instant EMI preview with reducing balance and simple interest
- **Amortization Schedule** - Full month-by-month breakdown (paginated)
- **Payment Tracking** - Log EMI payments, prepayments, and fees manually
- **Dashboard KPIs** - EMI, total payable, total interest, paid to date, remaining balance, progress %, estimated close date
- **3 Interactive Charts** - Principal vs interest (stacked area), remaining balance trend (line), cumulative paid (line)
- **5 Optimization Calculators:**
  - Monthly Extra Payment - see how extra payments shorten tenure
  - Lump Sum Prepayment - model one-time principal reductions
  - Tenure Reduction - calculate required EMI increase for shorter tenure
  - Target Close Date - find the EMI needed to finish by a specific date
  - EMI Increase - see new tenure when EMI is raised
- **Scenario Comparison Table** - Compare all scenarios ranked by net savings
- **Best Option Suggestion** - Rule-based ranking with plain-English explanation
- **Personalized Tips** - Context-aware financial tips based on loan characteristics
- **Edit Loan** - Update any loan field including tenure in years or months

### Financial Reviews
- **Weekly Reviews** - Week-over-week spending comparison and insights
- **Monthly Reviews** - Full monthly performance breakdown
- **Budget Performance** - How each budget category performed
- **Category Breakdowns** - Detailed per-category analysis

### AI Assistant (Multi-Agent)
- **9+ Specialized Agents** - Data Analyst, Cost Saving, Forecast, Goal, Scenario, Advisor, Benchmark, Coaching, and more
- **Natural Language Queries** - Ask anything about your finances in plain English
- **Model Selection** - Choose between GPT-4o-mini, GPT-4o, GPT-4 Turbo, GPT-3.5
- **Conversation History** - Persistent chat with message history
- **Rich Visualizations** - Inline charts, tables, and data breakdowns in responses
- **Contextual Suggestions** - Follow-up query suggestions after each response

### Smart Search
- **Three Search Modes** - Keyword, semantic (meaning-based), and hybrid
- **Natural Language Queries** - "Show me large purchases last month"
- **Filters & Grouping** - Group results by date, category, or merchant
- **Saved Searches** - Save and re-run frequent searches
- **CSV Export** - Export search results to spreadsheet

### Challenges
- **Challenge Types** - No-spend days, reduce category spending, savings boost, custom
- **Progress Tracking** - Real-time progress percentage
- **Suggested Challenges** - Pre-built challenge templates
- **Date Ranges** - Set start and end dates for each challenge

### Financial Education
- **Learning Modules** - Structured content across budgeting, investing, debt, savings, taxes
- **Difficulty Levels** - Beginner, intermediate, advanced
- **Quizzes** - Test knowledge with scored assessments
- **Progress Tracking** - Track completed modules and scores
- **Rich Content** - Formatted lessons with examples and key takeaways

### Family / Household
- **Create & Join Households** - Multi-member household management
- **Role-Based Access** - Owner, admin, member, viewer roles
- **Member Invitations** - Email-based invite system with expiration
- **Shared Budgets** - Collaborative budget tracking across the household
- **Shared Savings Goals** - Set and track shared financial goals together

### Gamification
- **Daily Streaks** - Track consecutive days of expense logging
- **Streak Countdown Timer** - 24-hour countdown showing time until streak expires
- **Freeze & Restore** - Protect streaks from accidental breaks
- **Badges & Achievements** - Earn rewards for financial milestones

### Notifications
- **Budget Alerts** - Warnings when budgets approach limits
- **Streak Reminders** - Notifications before streaks expire
- **System Notifications** - Important account and feature updates
- **Mark Read** - Bulk or individual notification management

### Micro-Savings
- **Round-Up Rules** - Round transactions to nearest 10/50/100 and save the difference
- **Percentage Rules** - Auto-save a percentage of each transaction
- **Fixed Amount Rules** - Save a fixed amount on each trigger
- **Goal Linking** - Connect savings rules to specific financial goals

### Onboarding
- **30-Day Journey** - Guided onboarding covering all features step by step
- **Progress Tracking** - See completed vs remaining onboarding steps
- **Skip Option** - Experienced users can skip the tour

### Settings & Account
- **Privacy Mode** - Hide sensitive financial data on screen
- **Account Management** - Profile and password settings
- **Subscription Tiers** - Free, Pro, and Premium plans with feature gating

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Docker Desktop (recommended) or local PostgreSQL
- npm or yarn

### One Command Setup (Recommended)

```bash
# First time setup - installs dependencies, starts Docker, sets up database
make setup

# Start development servers
make all
```

### Step by Step Setup

```bash
# 1. Install Dependencies
make install

# 2. Start Database (Docker)
make docker-up

# 3. Setup Database Schema
make db-push
make db-seed  # Optional: seed sample data

# 4. Start Development Servers
make dev
```

### Access Points
| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:4001 |
| API Docs (Swagger) | http://localhost:4001/api-docs |
| Database GUI | `make db-studio` |

### Demo Credentials
After seeding:
- **Email:** `demo@moneytracker.com`
- **Password:** `Demo@123456`

---

## 📚 API Reference

### API Endpoint Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant Auth as /api/v1/auth
    participant Trans as /api/v1/transactions
    participant Analytics as /api/v1/analytics
    participant Forecast as /api/v1/forecast
    participant Assistant as /api/v1/assistant

    Note over C,Auth: Authentication Flow
    C->>Auth: POST /signup
    Auth-->>C: User Created
    C->>Auth: POST /login
    Auth-->>C: JWT Cookie Set
    C->>Auth: GET /me
    Auth-->>C: User Profile

    Note over C,Trans: Transaction CRUD
    C->>Trans: POST / (Create)
    Trans-->>C: Transaction Created
    C->>Trans: GET / (List)
    Trans-->>C: Paginated Results
    C->>Trans: PATCH /:id (Update)
    Trans-->>C: Updated Transaction
    C->>Trans: DELETE /:id
    Trans-->>C: Deleted

    Note over C,Analytics: Analytics & Forecast
    C->>Analytics: GET /summary
    Analytics-->>C: Income/Expense Summary
    C->>Forecast: POST /run
    Forecast-->>C: Generated Forecast

    Note over C,Assistant: AI Assistant
    C->>Assistant: POST /conversations
    Assistant-->>C: New Conversation
    C->>Assistant: POST /:id/message
    Assistant-->>C: AI Response
```

### Endpoints Overview

| Module | Method | Endpoint | Description |
|--------|--------|----------|-------------|
| **Auth** | POST | `/api/v1/auth/signup` | Register new user |
| | POST | `/api/v1/auth/login` | Login |
| | POST | `/api/v1/auth/logout` | Logout |
| | GET | `/api/v1/auth/me` | Get current user |
| | POST | `/api/v1/auth/forgot-password` | Request password reset |
| | POST | `/api/v1/auth/reset-password` | Reset password with token |
| **Transactions** | GET | `/api/v1/transactions` | List with filters & pagination |
| | POST | `/api/v1/transactions` | Create transaction |
| | GET | `/api/v1/transactions/:id` | Get transaction |
| | PATCH | `/api/v1/transactions/:id` | Update transaction |
| | DELETE | `/api/v1/transactions/:id` | Delete transaction |
| **Categories** | GET | `/api/v1/categories` | List categories |
| | POST | `/api/v1/categories` | Create category |
| | PATCH | `/api/v1/categories/:id` | Update category |
| | DELETE | `/api/v1/categories/:id` | Delete category |
| **Budgets** | GET | `/api/v1/budgets` | List budgets |
| | POST | `/api/v1/budgets` | Create budget |
| | PATCH | `/api/v1/budgets/:id` | Update budget |
| | DELETE | `/api/v1/budgets/:id` | Delete budget |
| **Recurring** | GET | `/api/v1/recurring` | List recurring rules |
| | POST | `/api/v1/recurring` | Create rule |
| | PATCH | `/api/v1/recurring/:id` | Update rule |
| | DELETE | `/api/v1/recurring/:id` | Delete rule |
| **Analytics** | GET | `/api/v1/analytics/summary` | Income/expense summary |
| | GET | `/api/v1/analytics/categories` | Category breakdown |
| | GET | `/api/v1/analytics/trends` | Spending trends |
| **Forecast** | POST | `/api/v1/forecast/run` | Generate forecast |
| | GET | `/api/v1/forecast/latest` | Get latest forecast |
| **Search** | GET | `/api/v1/search` | Keyword/semantic/hybrid search |
| **Assistant** | POST | `/api/v1/assistant/conversations` | Create conversation |
| | GET | `/api/v1/assistant/conversations` | List conversations |
| | GET | `/api/v1/assistant/conversations/:id/messages` | Get messages |
| | POST | `/api/v1/assistant/conversations/:id/message` | Send message |
| **Smart Chat** | POST | `/api/v1/chat` | Send chat message (conversational expense tracking) |
| | GET | `/api/v1/chat/daily` | Get daily expense summary |
| | GET | `/api/v1/chat/state` | Get current chat state |
| | GET | `/api/v1/chat/categories` | Get available categories |
| | GET | `/api/v1/chat/analytics` | Get spending analytics |
| | POST | `/api/v1/chat/reset` | Reset chat conversation |
| **Loans** | GET | `/api/v1/loans` | List loans (filter by status, type) |
| | POST | `/api/v1/loans` | Create loan |
| | GET | `/api/v1/loans/:id` | Get loan detail + dashboard + schedule |
| | PUT | `/api/v1/loans/:id` | Update loan |
| | DELETE | `/api/v1/loans/:id` | Soft-delete loan |
| | GET | `/api/v1/loans/:id/payments` | List loan payments |
| | POST | `/api/v1/loans/:id/payments` | Add payment (EMI/prepayment/fee) |
| | DELETE | `/api/v1/loans/:id/payments/:pid` | Delete payment |
| | GET | `/api/v1/loans/:id/recommendations` | Get optimization scenarios |
| **Challenges** | GET | `/api/v1/challenges` | List challenges |
| | POST | `/api/v1/challenges` | Create challenge |
| | PATCH | `/api/v1/challenges/:id` | Update challenge |
| | DELETE | `/api/v1/challenges/:id` | Delete challenge |
| **Household** | POST | `/api/v1/household` | Create household |
| | GET | `/api/v1/household` | Get user's household |
| | POST | `/api/v1/household/invite` | Invite member |
| | POST | `/api/v1/household/join` | Join via invite token |
| | CRUD | `/api/v1/household/budgets` | Shared budget management |
| | CRUD | `/api/v1/household/goals` | Shared goal management |
| **Education** | GET | `/api/v1/education/modules` | List education modules |
| | GET | `/api/v1/education/modules/:id` | Get module content |
| | POST | `/api/v1/education/progress` | Submit quiz / mark complete |
| | GET | `/api/v1/education/progress` | Get user progress |
| **Gamification** | GET | `/api/v1/gamification/streak` | Get current streak |
| | POST | `/api/v1/gamification/streak/freeze` | Freeze streak |
| | POST | `/api/v1/gamification/streak/restore` | Restore streak |
| | GET | `/api/v1/gamification/badges` | List badges |
| **Notifications** | GET | `/api/v1/notifications` | List notifications |
| | PATCH | `/api/v1/notifications/:id/read` | Mark as read |
| | POST | `/api/v1/notifications/read-all` | Mark all as read |
| **Micro-Savings** | GET | `/api/v1/micro-savings` | List savings rules |
| | POST | `/api/v1/micro-savings` | Create rule |
| | PATCH | `/api/v1/micro-savings/:id` | Update rule |
| | DELETE | `/api/v1/micro-savings/:id` | Delete rule |
| **Reviews** | GET | `/api/v1/reviews/weekly` | Weekly financial review |
| | GET | `/api/v1/reviews/monthly` | Monthly financial review |
| **Onboarding** | GET | `/api/v1/onboarding/progress` | Get onboarding progress |
| | POST | `/api/v1/onboarding/step` | Complete onboarding step |
| | GET | `/api/v1/onboarding/privacy-mode` | Get privacy mode status |
| | POST | `/api/v1/onboarding/privacy-mode` | Toggle privacy mode |

---

## 📁 Project Structure

```mermaid
flowchart TB
    subgraph Root["📁 AI-Money-Expensive-2.0"]
        direction TB
        
        subgraph Backend["📂 backend/"]
            direction TB
            subgraph Prisma["📂 prisma/"]
                Schema["schema.prisma"]
                Seed["seed.ts"]
            end
            
            subgraph Src["📂 src/"]
                subgraph Config["📂 config/"]
                    DB["database.ts"]
                    Env["env.ts"]
                    Swagger["swagger.ts"]
                end
                
                subgraph Middleware["📂 middleware/"]
                    AuthMW["auth.ts"]
                    RateLimit["rateLimiter.ts"]
                    ErrorHandler["errorHandler.ts"]
                end
                
                subgraph Modules["📂 modules/"]
                    Auth["auth/"]
                    Trans["transactions/"]
                    Cat["categories/"]
                    Rec["recurring/"]
                    Analytics["analytics/"]
                    Forecast["forecast/"]
                    Search["search/"]
                    Budgets["budgets/"]
                    Gamification["gamification/"]
                    Assistant["assistant/"]
                    Loans["loans/"]
                    Challenges["challenges/"]
                    Household["household/"]
                    Education["education/"]
                    Notifications["notifications/"]
                    MicroSavings["micro-savings/"]
                    Onboarding["onboarding/"]
                end
                
                subgraph Services["📂 services/"]
                    OpenAI["openai.service.ts"]
                    Cache["cache.service.ts"]
                    Scheduler["scheduler.service.ts"]
                end
                
                Utils["📂 utils/"]
            end
            
            Tests["📂 tests/"]
        end
        
        subgraph Frontend["📂 frontend/"]
            direction TB
            subgraph FESrc["📂 src/"]
                subgraph App["📂 app/"]
                    AuthPages["(auth)/"]
                    DashPages["(dashboard)/"]
                end
                
                subgraph Components["📂 components/"]
                    UI["ui/"]
                    Dashboard["dashboard/"]
                    SearchComp["search/"]
                    SmartSpend["smart-spend/"]
                    NotifComp["notifications/"]
                end
                
                Hooks["📂 hooks/"]
                Lib["📂 lib/"]
            end
            
            FETests["📂 tests/"]
        end
        
        subgraph Infra["📂 infra/"]
            Docker["docker-compose.yml"]
            InitSQL["init.sql"]
        end
        
        subgraph GitHub["📂 .github/"]
            Workflows["workflows/ci.yml"]
        end
        
        Makefile["Makefile"]
    end

    style Root fill:#f5f5f5
    style Backend fill:#e3f2fd
    style Frontend fill:#e8f5e9
    style Infra fill:#fff3e0
    style GitHub fill:#fce4ec
```

### Project Structure Details

```mermaid
sequenceDiagram
    participant B as Backend
    participant F as Frontend
    participant I as Infra
    participant G as GitHub

    Note over B: Node.js + Express + TypeScript
    B->>B: prisma/ - Database Schema (20+ models)
    B->>B: src/config/ - Configuration
    B->>B: src/middleware/ - Auth, Rate Limit, CSRF
    B->>B: src/modules/ - 18 Feature Modules
    B->>B: src/services/ - OpenAI, Cache, Scheduler
    B->>B: tests/ - Jest Unit + Integration Tests

    Note over F: Next.js 16 + React 19
    F->>F: app/(auth)/ - Login, Signup, Reset
    F->>F: app/(dashboard)/ - 14 Feature Pages
    F->>F: components/ - UI, Smart Spend, Notifications
    F->>F: hooks/ - Custom Hooks
    F->>F: lib/ - API Client, Query Keys, Utils

    Note over I: Docker + PostgreSQL + Redis
    I->>I: docker-compose.yml
    I->>I: init.sql - Extensions & RLS

    Note over G: CI/CD Pipeline
    G->>G: workflows/ci.yml
```

---

## 🔒 Security

### Security Flow

```mermaid
sequenceDiagram
    participant Client as Client
    participant Helmet as Helmet
    participant CORS as CORS
    participant Rate as Rate Limiter
    participant JWT as JWT Auth
    participant Zod as Zod Validation
    participant RLS as PostgreSQL RLS

    Client->>Helmet: HTTP Request
    Helmet->>Helmet: Add Security Headers
    Note over Helmet: X-Content-Type-Options<br/>X-Frame-Options<br/>CSP Headers
    
    Helmet->>CORS: Forward Request
    CORS->>CORS: Check Origin
    Note over CORS: Allow: localhost:3000
    
    CORS->>Rate: Forward Request
    Rate->>Rate: Check Request Count
    Note over Rate: 100 req / 15 min
    
    Rate->>JWT: Forward Request
    JWT->>JWT: Verify Cookie Token
    Note over JWT: bcrypt (cost 12)<br/>httpOnly Cookie
    
    JWT->>Zod: Forward Request
    Zod->>Zod: Validate Input Schema
    Note over Zod: Type Safety<br/>Sanitization
    
    Zod->>RLS: Database Query
    RLS->>RLS: Apply Row Policy
    Note over RLS: WHERE user_id = $1
    
    RLS-->>Client: Secure Response
```

### Security Features

| Layer | Technology | Protection |
|-------|------------|------------|
| **Password** | bcrypt (cost 12) | Brute force attacks |
| **Session** | JWT + httpOnly Cookie | XSS attacks |
| **API** | CORS + Helmet | Cross-origin attacks |
| **Rate** | Redis Rate Limiter | DDoS attacks |
| **Database** | Row Level Security | Data isolation |
| **Input** | Zod Schemas | Injection attacks |

---

## 🧪 Testing

### Test Execution Flow

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Jest as Jest<br/>(Unit Tests)
    participant PW as Playwright<br/>(E2E Tests)
    participant DB as Test Database
    participant CI as GitHub Actions

    Note over Dev,CI: Local Development
    Dev->>Jest: npm test (backend)
    Jest->>DB: Setup Test DB
    Jest->>Jest: Run Unit Tests
    Jest->>Jest: Run Integration Tests
    Jest-->>Dev: Test Results

    Dev->>PW: npm run test:e2e (frontend)
    PW->>PW: Start Browser
    PW->>PW: Run E2E Scenarios
    PW-->>Dev: E2E Results

    Note over Dev,CI: CI/CD Pipeline
    Dev->>CI: Push to GitHub
    
    par Backend Job
        CI->>CI: npm ci
        CI->>CI: npm run lint
        CI->>CI: npm run build
        CI->>DB: Setup PostgreSQL
        CI->>CI: npm test
    and Frontend Job
        CI->>CI: npm ci
        CI->>CI: npm run lint
        CI->>CI: npm run build
    end
    
    CI->>CI: Run E2E Tests
    CI-->>Dev: All Checks Passed ✓
```

### Test Commands

```bash
# Backend Tests
cd backend
npm test                 # Run all tests
npm run test:watch       # Watch mode
npm run test:coverage    # With coverage

# Frontend Tests
cd frontend
npm test                 # Unit tests
npm run test:e2e         # E2E tests (Playwright)
```

### CI/CD Pipeline
The GitHub Actions workflow runs on every push/PR:
1. **Backend Job:** Lint → Build → Test (with PostgreSQL service)
2. **Frontend Job:** Lint → Build
3. **E2E Job:** Full integration tests

---

## 📋 Makefile Commands

| Command | Description |
|---------|-------------|
| `make all` | Start everything: Docker, migrate DB, run dev servers |
| `make dev` | Run both backend and frontend in dev mode |
| `make docker-up` | Start PostgreSQL + Redis containers |
| `make db-push` | Push schema changes to database |
| `make db-seed` | Seed database with sample data |
| `make test` | Run all tests |
| `make lint` | Run linters on both projects |
| `make clean-all` | Full cleanup |

Run `make help` for all available commands.

---

## 🔀 Git Workflow

### Branch Strategy

```mermaid
gitGraph
    commit id: "Initial"
    branch feature/add-budget-alerts
    checkout feature/add-budget-alerts
    commit id: "Add budget logic"
    commit id: "Create alerts"
    commit id: "Add tests"
    checkout main
    merge feature/add-budget-alerts id: "PR #1" tag: "v1.1"
    branch feature/ai-goal-tracking
    checkout feature/ai-goal-tracking
    commit id: "Implement goal agent"
    commit id: "Add affordability"
    checkout main
    merge feature/ai-goal-tracking id: "PR #2"
    branch fix/login-bug
    checkout fix/login-bug
    commit id: "Fix redirect"
    checkout main
    merge fix/login-bug id: "PR #3" tag: "v1.2"
```

### Branch Naming Convention

| Prefix | Purpose | Example |
|--------|---------|---------|
| `feature/` | New features | `feature/dark-mode` |
| `fix/` | Bug fixes | `fix/auth-error` |
| `hotfix/` | Urgent production fixes | `hotfix/security-patch` |
| `refactor/` | Code refactoring | `refactor/api-layer` |
| `docs/` | Documentation | `docs/api-reference` |
| `test/` | Test additions | `test/e2e-coverage` |

---

### Git Contribution Flow (Sequence Diagram)

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Local as Local Repo
    participant Origin as Origin<br/>(Your Fork)
    participant Upstream as Upstream<br/>(Main Repo)
    participant CI as GitHub Actions
    participant Review as Reviewer

    Note over Dev,Upstream: Initial Setup
    Dev->>Upstream: Fork Repository
    Upstream-->>Origin: Repository Forked
    Dev->>Origin: git clone
    Origin-->>Local: Clone Complete
    Dev->>Local: git remote add upstream
    Local-->>Upstream: Remote Added

    Note over Dev,Review: Feature Development
    Dev->>Local: git checkout -b feature/new-feature
    Local-->>Dev: Branch Created
    Dev->>Local: Write Code + Tests
    Dev->>Local: git add .
    Dev->>Local: git commit -m "feat: add feature"
    Local-->>Dev: Changes Committed

    Note over Dev,Review: Push & Pull Request
    Dev->>Local: git push -u origin feature/new-feature
    Local->>Origin: Push Branch
    Origin-->>Dev: Branch Pushed
    Dev->>Upstream: Create Pull Request
    Upstream-->>CI: Trigger CI Pipeline

    Note over CI: Automated Checks
    CI->>CI: Run Lint
    CI->>CI: Run Build
    CI->>CI: Run Tests
    CI-->>Upstream: CI Status

    Note over Review,Upstream: Code Review
    Upstream->>Review: Request Review
    Review->>Upstream: Review Changes
    Review-->>Dev: Approve / Request Changes

    Note over Dev,Upstream: Merge
    Upstream->>Upstream: Squash & Merge
    Upstream-->>Origin: PR Merged
    Dev->>Local: git checkout main
    Dev->>Local: git pull upstream main
    Upstream-->>Local: Sync Complete
    Dev->>Local: git branch -d feature/new-feature
    Local-->>Dev: Cleanup Complete
```

---

### Git Contribution Flow (Detailed)

```mermaid
sequenceDiagram
    box rgb(240, 248, 255) Local Environment
        participant Dev as Developer
        participant WD as Working<br/>Directory
        participant Stage as Staging<br/>Area
        participant Local as Local<br/>Repository
    end
    
    box rgb(255, 250, 240) Remote Repositories
        participant Origin as Origin<br/>(Fork)
        participant Upstream as Upstream<br/>(Main)
    end
    
    box rgb(240, 255, 240) CI/CD & Review
        participant CI as GitHub<br/>Actions
        participant Rev as Code<br/>Reviewer
    end

    Note over Dev,Upstream: 1. Setup Phase
    Dev->>Upstream: Click "Fork" on GitHub
    Upstream-->>Origin: Repository Forked
    Dev->>Origin: git clone <fork-url>
    Origin-->>Local: Clone to Local
    Dev->>Local: git remote add upstream <url>

    Note over Dev,Local: 2. Branch Phase
    Dev->>Local: git checkout main
    Dev->>Local: git pull upstream main
    Upstream-->>Local: Latest Changes
    Dev->>Local: git checkout -b feature/xyz

    Note over Dev,Stage: 3. Development Phase
    loop Development Cycle
        Dev->>WD: Edit Files
        Dev->>Stage: git add <files>
        WD-->>Stage: Stage Changes
        Dev->>Local: git commit -m "message"
        Stage-->>Local: Create Commit
    end

    Note over Local,Origin: 4. Push Phase
    Dev->>Local: git push -u origin feature/xyz
    Local->>Origin: Upload Branch

    Note over Origin,Upstream: 5. Pull Request Phase
    Dev->>Upstream: Open Pull Request
    Upstream->>CI: Trigger Workflow
    
    CI->>CI: Lint Check
    CI->>CI: Build Project
    CI->>CI: Run Unit Tests
    CI->>CI: Run E2E Tests
    CI-->>Upstream: Report Status

    Note over Upstream,Rev: 6. Review Phase
    Upstream->>Rev: Assign Reviewer
    Rev->>Upstream: Review Code
    
    alt Changes Requested
        Rev-->>Dev: Request Changes
        Dev->>WD: Fix Issues
        Dev->>Stage: git add .
        Dev->>Local: git commit -m "fix: address review"
        Dev->>Origin: git push
        Origin->>Upstream: Update PR
    else Approved
        Rev-->>Upstream: Approve PR
    end

    Note over Upstream,Local: 7. Merge & Cleanup Phase
    Upstream->>Upstream: Squash & Merge
    Dev->>Local: git checkout main
    Dev->>Local: git pull upstream main
    Upstream-->>Local: Sync Main
    Dev->>Local: git branch -d feature/xyz
    Dev->>Origin: git push origin --delete feature/xyz
```

---

### CI/CD Pipeline Flow

```mermaid
sequenceDiagram
    participant PR as Pull Request
    participant GH as GitHub
    participant R1 as Runner<br/>(Backend)
    participant R2 as Runner<br/>(Frontend)
    participant R3 as Runner<br/>(E2E)
    participant DB as PostgreSQL<br/>Service

    PR->>GH: PR Created/Updated
    GH->>GH: Trigger Workflow

    par Backend Job
        GH->>R1: Start Backend Job
        R1->>R1: Checkout Code
        R1->>R1: Setup Node.js 20
        R1->>R1: npm ci
        R1->>R1: npm run lint
        R1->>R1: npm run build
        R1->>DB: Start PostgreSQL
        DB-->>R1: Ready
        R1->>R1: prisma migrate
        R1->>R1: npm test
        R1-->>GH: Backend ✓
    and Frontend Job
        GH->>R2: Start Frontend Job
        R2->>R2: Checkout Code
        R2->>R2: Setup Node.js 20
        R2->>R2: npm ci
        R2->>R2: npm run lint
        R2->>R2: npm run build
        R2-->>GH: Frontend ✓
    end

    GH->>GH: Wait for Backend & Frontend

    GH->>R3: Start E2E Job
    R3->>R3: Setup Environment
    R3->>DB: Start PostgreSQL
    R3->>R3: Start Backend Server
    R3->>R3: Install Playwright
    R3->>R3: Run E2E Tests
    R3-->>GH: E2E ✓

    GH-->>PR: All Checks Passed ✓
```

---

### Git User Flow (Contributing)

#### Overview Flow

```mermaid
flowchart LR
    A[🍴 Fork] --> B[📥 Clone]
    B --> C[🌿 Branch]
    C --> D[💻 Code]
    D --> E[📝 Commit]
    E --> F[🚀 Push]
    F --> G[🔃 PR]
    G --> H{CI/CD}
    H -->|Pass| I[👀 Review]
    H -->|Fail| D
    I -->|Approved| J[✅ Merge]
    I -->|Changes| D
    J --> K[🎉 Done]
    
    style A fill:#e1f5fe
    style J fill:#c8e6c9
    style K fill:#fff9c4
```

---

#### Step 1: Fork & Clone

```mermaid
flowchart TB
    subgraph GitHub
        A[("🔵 Original Repo<br/>(upstream)")] -->|Fork| B[("🟢 Your Fork<br/>(origin)")]
    end
    
    subgraph Local["Your Machine"]
        B -->|git clone| C[("💻 Local Clone")]
        C -->|git remote add upstream| A
    end
    
    style A fill:#1976d2,color:#fff
    style B fill:#388e3c,color:#fff
    style C fill:#7b1fa2,color:#fff
```

```bash
# Fork via GitHub UI, then:
git clone https://github.com/YOUR_USERNAME/AI-Money-Expensive-2.0.git
cd AI-Money-Expensive-2.0
git remote add upstream https://github.com/ORIGINAL/AI-Money-Expensive-2.0.git
```

---

#### Step 2: Create Feature Branch

```mermaid
gitGraph
    commit id: "main-1"
    commit id: "main-2"
    branch feature/my-feature
    checkout feature/my-feature
    commit id: "Start feature"
```

```bash
# Ensure main is up to date
git checkout main
git pull upstream main

# Create new branch
git checkout -b feature/add-dark-mode
```

---

#### Step 3: Develop & Commit

```mermaid
flowchart LR
    A["📝 Write Code"] --> B["📂 Stage Changes<br/><code>git add .</code>"]
    B --> C["💾 Commit<br/><code>git commit -m '...'</code>"]
    C --> D{More changes?}
    D -->|Yes| A
    D -->|No| E["✅ Ready to Push"]
    
    style A fill:#fff3e0
    style B fill:#e3f2fd
    style C fill:#e8f5e9
    style E fill:#c8e6c9
```

**Commit Message Format:**

```
type(scope): description

Examples:
✓ feat(auth): add password reset functionality
✓ fix(transactions): resolve pagination bug
✓ docs(readme): add architecture diagrams
✓ test(forecast): add unit tests for ML model
✓ refactor(api): simplify error handling
```

---

#### Step 4: Push & Create Pull Request

```mermaid
sequenceDiagram
    participant L as 💻 Local
    participant O as 🟢 Origin (Fork)
    participant U as 🔵 Upstream
    
    L->>O: git push -u origin feature/my-feature
    Note over O: Branch pushed
    O->>U: Create Pull Request
    Note over U: PR #123 opened
```

```bash
# Push to your fork
git push -u origin feature/add-dark-mode

# Create PR via CLI (optional)
gh pr create --title "Add dark mode support" --body "Description..."
```

---

#### Step 5: CI/CD & Code Review

```mermaid
flowchart TB
    A["🔃 Pull Request Created"] --> B["⚙️ GitHub Actions CI"]
    
    subgraph CI["CI Pipeline"]
        B --> C["🔍 Lint Check"]
        C --> D["🔨 Build"]
        D --> E["🧪 Unit Tests"]
        E --> F["🎭 E2E Tests"]
    end
    
    F --> G{All Passed?}
    G -->|❌ No| H["Fix Issues"]
    H --> I["Push Fixes"]
    I --> B
    G -->|✅ Yes| J["👥 Code Review"]
    
    J --> K{Approved?}
    K -->|Changes Requested| H
    K -->|✅ Approved| L["🔀 Merge to Main"]
    
    L --> M["🎉 Deployed!"]
    
    style A fill:#e3f2fd
    style L fill:#c8e6c9
    style M fill:#fff9c4
```

---

#### Step 6: Sync & Cleanup

```mermaid
flowchart LR
    A["PR Merged"] --> B["git checkout main"]
    B --> C["git pull upstream main"]
    C --> D["git push origin main"]
    D --> E["git branch -d feature/..."]
    E --> F["✨ Clean!"]
    
    style A fill:#c8e6c9
    style F fill:#fff9c4
```

```bash
# After PR is merged
git checkout main
git pull upstream main
git push origin main

# Delete feature branch
git branch -d feature/add-dark-mode
git push origin --delete feature/add-dark-mode
```

---

### Complete Workflow State Diagram

```mermaid
stateDiagram-v2
    [*] --> Fork: Start Contributing
    Fork --> Clone: git clone
    Clone --> Branch: git checkout -b
    Branch --> Code: Write code
    Code --> Stage: git add
    Stage --> Commit: git commit
    Commit --> Code: More changes
    Commit --> Push: git push
    Push --> PR: Create PR
    PR --> CI: Automated
    CI --> Review: CI Passed
    CI --> Code: CI Failed
    Review --> Merge: Approved
    Review --> Code: Changes requested
    Merge --> Sync: Pull latest
    Sync --> [*]: Ready for next feature
```

---

### Pull Request Lifecycle

```mermaid
flowchart TB
    subgraph Creation["📝 PR Creation"]
        A["Open PR"] --> B["Add Description"]
        B --> C["Request Reviewers"]
    end
    
    subgraph Checks["✅ Automated Checks"]
        C --> D["CI Pipeline"]
        D --> E["Security Scan"]
        E --> F["Code Coverage"]
    end
    
    subgraph Review["👀 Review Process"]
        F --> G["Code Review"]
        G --> H{"Feedback?"}
        H -->|Comments| I["Address Feedback"]
        I --> D
        H -->|Approved| J["Ready to Merge"]
    end
    
    subgraph Merge["🔀 Merge"]
        J --> K{"Merge Strategy"}
        K -->|Squash| L["Squash & Merge"]
        K -->|Merge| M["Merge Commit"]
        K -->|Rebase| N["Rebase & Merge"]
    end
    
    L --> O["🎉 Merged!"]
    M --> O
    N --> O
    
    style A fill:#e3f2fd
    style O fill:#c8e6c9
```

---

### Quick Reference Commands

```bash
# 🚀 Initial Setup
git clone <your-fork-url>
git remote add upstream <original-repo-url>

# 🌿 Start New Feature
git checkout main
git pull upstream main
git checkout -b feature/your-feature

# 💻 Daily Development
git add .
git commit -m "feat(scope): description"
git push origin feature/your-feature

# 🔄 Keep Branch Updated
git fetch upstream
git rebase upstream/main

# 🧹 After PR Merged
git checkout main
git pull upstream main
git branch -d feature/your-feature
```

---

### Git Commands Cheatsheet

```mermaid
mindmap
  root((Git Commands))
    Setup
      git clone
      git remote add
      git config
    Branching
      git branch
      git checkout
      git switch
      git merge
    Changes
      git status
      git add
      git commit
      git stash
    Sync
      git fetch
      git pull
      git push
      git rebase
    History
      git log
      git diff
      git blame
      git show
```

---

## 🤝 Contributing

We welcome contributions! Please follow the Git workflow above and:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes with descriptive messages
4. **Push** to your fork (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Contribution Guidelines
- Follow the existing code style
- Write tests for new features
- Update documentation as needed
- Keep commits atomic and well-described

---

## 📄 License

This project is licensed under the MIT License.

---

<p align="center">
  Made with ❤️ by the AI Money Tracker Team
</p>
