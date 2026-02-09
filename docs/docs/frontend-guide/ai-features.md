---
sidebar_position: 5
title: AI Features
---

# AI Features

## AI Assistant

The `/assistant` page provides a chat interface to the multi-agent AI system.

### Capabilities

| Agent | What It Does |
|-------|-------------|
| Data Analyst | Queries spending data, generates charts, answers data questions |
| Cost Saving | Identifies spending patterns and suggests savings |
| Cost Optimizer | Creates budget plans and action items |
| Forecast | Predicts future spending with confidence levels |
| Goal Tracker | Tracks progress toward financial goals |
| Scenario | Runs what-if simulations ("What if I reduce dining out by 50%?") |
| Advisor | Holistic financial health assessment |
| Benchmark | Compares spending against demographics |
| Finance Assistant | Formats responses, generates summaries |

### Example Queries

- "How much did I spend on food this month?"
- "What are my biggest expense categories?"
- "Can I afford a vacation next month?"
- "What if I switch from Swiggy to cooking at home?"
- "How does my spending compare to others my age?"
- "Give me a savings plan to hit 1 lakh by December"

### Chat Interface

- Message input with send button
- AI responses include formatted text, data tables, and charts
- Suggestions chips for follow-up questions
- Model selector (GPT-4o-mini, GPT-4o, GPT-4 Turbo)
- Conversation history in sidebar
- Delete individual or all conversations

## Smart Spend

The `/smart-spend` page is the conversational expense tracker:

### Flow
1. **Greeting**: Time-based greeting with today's summary
2. **Input**: Natural language ("200 chai, 500 lunch")
3. **Parse**: AI extracts amount, category, merchant
4. **Preview**: Shows parsed transactions for confirmation
5. **Confirm**: Saves to database
6. **Summary**: Running daily total with category breakdown

### Features
- **Multi-expense parsing**: "200 chai, 500 lunch, 150 auto" creates 3 transactions
- **Smart categorization**: Learns from past transactions
- **Daily summaries**: Shows total spending by category
- **Quick add buttons**: Common expense shortcuts
