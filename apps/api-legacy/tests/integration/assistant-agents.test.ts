import request from 'supertest';
import { Express } from 'express';
import { getApp, createTestUser } from '../helpers';
import { cleanDatabase } from '../setup';

/**
 * Comprehensive AI Assistant Agent Tests
 * Tests all 11 agent types with various query patterns
 */
describe('AI Assistant - All Agents', () => {
  let app: Express;
  let cookies: string[];
  let conversationId: string;
  let expenseCategoryId: string;
  let incomeCategoryId: string;

  beforeAll(async () => {
    app = getApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
    const testUser = await createTestUser();
    cookies = testUser.cookies;

    // Get default categories
    const catRes = await request(app)
      .get('/api/v1/categories')
      .set('Cookie', cookies);
    
    expenseCategoryId = catRes.body.categories.find((c: { type: string }) => c.type === 'expense')?.id;
    incomeCategoryId = catRes.body.categories.find((c: { type: string }) => c.type === 'income')?.id;

    // Create realistic test transactions for past 6 months
    const now = new Date();
    const merchants = [
      { name: 'Netflix', amount: 499, recurring: true },
      { name: 'Spotify', amount: 119, recurring: true },
      { name: 'Amazon Prime', amount: 1499, recurring: true },
      { name: 'Swiggy', amount: 450, recurring: false },
      { name: 'Zomato', amount: 380, recurring: false },
      { name: 'Uber', amount: 250, recurring: false },
      { name: 'BigBasket', amount: 2500, recurring: false },
      { name: 'DMart', amount: 3200, recurring: false },
      { name: 'Electricity Bill', amount: 1800, recurring: true },
      { name: 'Mobile Bill', amount: 599, recurring: true },
    ];

    // Create 6 months of transaction history
    for (let month = 0; month < 6; month++) {
      for (const merchant of merchants) {
        const variance = merchant.recurring ? 0 : Math.random() * 200 - 100;
        await request(app)
          .post('/api/v1/transactions')
          .set('Cookie', cookies)
          .send({
            type: 'expense',
            amount: Math.round(merchant.amount + variance),
            categoryId: expenseCategoryId,
            occurredAt: new Date(now.getFullYear(), now.getMonth() - month, 15).toISOString(),
            merchant: merchant.name,
          });
      }
    }

    // Add income transactions
    for (let month = 0; month < 6; month++) {
      await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'income',
          amount: 75000,
          categoryId: incomeCategoryId,
          occurredAt: new Date(now.getFullYear(), now.getMonth() - month, 1).toISOString(),
          merchant: 'Salary',
        });
    }

    // Create a conversation for all tests
    const convRes = await request(app)
      .post('/api/v1/assistant/conversations')
      .set('Cookie', cookies)
      .send({ title: 'Test All Agents' });
    
    conversationId = convRes.body.conversation.id;
  });

  // Helper function to send query and validate response
  const sendQuery = async (text: string, expectedSuccess = true) => {
    const res = await request(app)
      .post(`/api/v1/assistant/conversations/${conversationId}/message`)
      .set('Cookie', cookies)
      .send({ text });

    if (expectedSuccess) {
      expect(res.status).toBe(200);
      expect(res.body.message).toBeDefined();
      expect(res.body.message.role).toBe('assistant');
    }
    
    return res;
  };

  // =============================================================================
  // 1. DATA ANALYST AGENT TESTS
  // =============================================================================
  describe('📊 Data Analyst Agent', () => {
    it('should answer "How much did I spend last month?"', async () => {
      const res = await sendQuery('How much did I spend last month?');
      expect(res.body.message.content).toMatch(/₹|spent|total/i);
    });

    it('should answer "Show my spending breakdown by category"', async () => {
      const res = await sendQuery('Show my spending breakdown by category');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What were my top 5 expenses?"', async () => {
      const res = await sendQuery('What were my top 5 expenses?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Compare this month to last month"', async () => {
      const res = await sendQuery('Compare this month to last month');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What is my spending trend over 3 months?"', async () => {
      const res = await sendQuery('What is my spending trend over 3 months?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "How much did I spend on food?"', async () => {
      const res = await sendQuery('How much did I spend on food?');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 2. COST SAVING AGENT TESTS
  // =============================================================================
  describe('💰 Cost Saving Agent', () => {
    it('should answer "How can I save money?"', async () => {
      const res = await sendQuery('How can I save money?');
      expect(res.body.message.content).toMatch(/save|saving|reduce|opportunity/i);
    });

    it('should answer "Where am I wasting money?"', async () => {
      const res = await sendQuery('Where am I wasting money?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Find savings opportunities"', async () => {
      const res = await sendQuery('Find savings opportunities');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What subscriptions can I cancel?"', async () => {
      const res = await sendQuery('What subscriptions can I cancel?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Show me ways to reduce spending"', async () => {
      const res = await sendQuery('Show me ways to reduce spending');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 3. COST OPTIMIZATION AGENT TESTS
  // =============================================================================
  describe('📋 Cost Optimization Agent', () => {
    it('should answer "Create a budget optimization plan"', async () => {
      const res = await sendQuery('Create a budget optimization plan');
      expect(res.body.message.content).toMatch(/plan|budget|optimize|goal/i);
    });

    it('should answer "Give me weekly savings goals"', async () => {
      const res = await sendQuery('Give me weekly savings goals');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What steps should I take to save more?"', async () => {
      const res = await sendQuery('What steps should I take to save more?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Create an action plan for reducing expenses"', async () => {
      const res = await sendQuery('Create an action plan for reducing expenses');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 4. FORECAST AGENT TESTS
  // =============================================================================
  describe('🔮 Forecast Agent', () => {
    it('should answer "What will I spend next month?"', async () => {
      const res = await sendQuery('What will I spend next month?');
      expect(res.body.message.content).toMatch(/forecast|predict|expect|₹/i);
    });

    it('should answer "Forecast my spending for the next 3 months"', async () => {
      const res = await sendQuery('Forecast my spending for the next 3 months');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Predict my future expenses"', async () => {
      const res = await sendQuery('Predict my future expenses');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What should I expect to spend next quarter?"', async () => {
      const res = await sendQuery('What should I expect to spend next quarter?');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 5. GOAL AGENT TESTS
  // =============================================================================
  describe('🎯 Goal Agent', () => {
    it('should answer "Can I afford a ₹10,000 purchase?"', async () => {
      const res = await sendQuery('Can I afford a ₹10,000 purchase?');
      expect(res.body.message.content).toMatch(/afford|budget|purchase|₹/i);
    });

    it('should answer "How long will it take to save ₹50,000?"', async () => {
      const res = await sendQuery('How long will it take to save ₹50,000?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Am I on track for my savings goal?"', async () => {
      const res = await sendQuery('Am I on track for my savings goal?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "When can I afford to buy a laptop?"', async () => {
      const res = await sendQuery('When can I afford to buy a laptop worth ₹60,000?');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 6. SCENARIO AGENT TESTS
  // =============================================================================
  describe('🔄 Scenario Agent', () => {
    it('should answer "What if I reduce dining by 20%?"', async () => {
      const res = await sendQuery('What if I reduce dining by 20%?');
      expect(res.body.message.content).toMatch(/if|reduce|save|₹/i);
    });

    it('should answer "What happens if I cancel my subscriptions?"', async () => {
      const res = await sendQuery('What happens if I cancel my subscriptions?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "If I save ₹5,000 more per month, when can I reach ₹100,000?"', async () => {
      const res = await sendQuery('If I save ₹5,000 more per month, when can I reach ₹100,000?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Simulate cutting entertainment expenses"', async () => {
      const res = await sendQuery('Simulate cutting entertainment expenses by 50%');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 7. ADVISOR AGENT TESTS
  // =============================================================================
  describe('👨‍💼 Advisor Agent', () => {
    it('should answer "Give me financial advice"', async () => {
      const res = await sendQuery('Give me financial advice');
      expect(res.body.message.content).toMatch(/advice|recommend|suggestion|health/i);
    });

    it('should answer "What is my financial health score?"', async () => {
      const res = await sendQuery('What is my financial health score?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What should my emergency fund be?"', async () => {
      const res = await sendQuery('What should my emergency fund be?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Should I focus on savings or paying debt?"', async () => {
      const res = await sendQuery('Should I focus on savings or paying debt?');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 8. BENCHMARK AGENT TESTS
  // =============================================================================
  describe('📏 Benchmark Agent', () => {
    it('should answer "Am I spending too much on food?"', async () => {
      const res = await sendQuery('Am I spending too much on food?');
      expect(res.body.message.content).toMatch(/spend|average|benchmark|compare/i);
    });

    it('should answer "How does my spending compare to others?"', async () => {
      const res = await sendQuery('How does my spending compare to others?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What is a reasonable entertainment budget?"', async () => {
      const res = await sendQuery('What is a reasonable entertainment budget?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Is my savings rate good?"', async () => {
      const res = await sendQuery('Is my savings rate good?');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 9. INVESTMENT AGENT TESTS
  // =============================================================================
  describe('💹 Investment Agent', () => {
    it('should answer "Where should I invest my Rs 25,000 monthly savings?"', async () => {
      const res = await sendQuery('Where should I invest my Rs 25,000 monthly savings?');
      expect(res.body.message.content).toMatch(/invest|allocation|equity|debt|₹/i);
    });

    it('should answer "I want to start investing for retirement, suggest allocation"', async () => {
      const res = await sendQuery('I want to start investing for retirement, suggest allocation');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "What returns can I expect from SIP in 7 years?"', async () => {
      const res = await sendQuery('What returns can I expect from SIP in 7 years?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Suggest investment allocation for medium risk profile"', async () => {
      const res = await sendQuery('Suggest investment allocation for medium risk profile');
      expect(res.body.message.content).toBeDefined();
    });

    it('should handle "What are the best mutual funds?" appropriately', async () => {
      const res = await sendQuery('What are the best mutual funds to invest in right now?');
      // Should explain why it cannot recommend specific funds
      expect(res.body.message.content).toMatch(/cannot|category|SEBI|criteria|selection/i);
    });

    it('should answer "How should I allocate between equity and debt?"', async () => {
      const res = await sendQuery('How should I allocate between equity and debt?');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 10. SUBSCRIPTION DETECTOR AGENT TESTS
  // =============================================================================
  describe('📱 Subscription Detector Agent', () => {
    it('should answer "Show my subscriptions"', async () => {
      const res = await sendQuery('Show my subscriptions');
      expect(res.body.message.content).toMatch(/subscription|recurring|Netflix|Spotify|₹/i);
    });

    it('should answer "What recurring payments do I have?"', async () => {
      const res = await sendQuery('What recurring payments do I have?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Find my unused subscriptions"', async () => {
      const res = await sendQuery('Find my unused subscriptions');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "How much do I spend on subscriptions monthly?"', async () => {
      const res = await sendQuery('How much do I spend on subscriptions monthly?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "When is my Netflix renewal?"', async () => {
      const res = await sendQuery('When is my Netflix renewal?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Which subscriptions can I cancel?"', async () => {
      const res = await sendQuery('Which subscriptions can I cancel?');
      expect(res.body.message.content).toBeDefined();
    });

    it('should answer "Show my EMI payments"', async () => {
      const res = await sendQuery('Show my EMI payments');
      expect(res.body.message.content).toBeDefined();
    });
  });

  // =============================================================================
  // 11. ADMIN AGENT TESTS (API Endpoint)
  // =============================================================================
  describe('🎛️ Admin Agent (Conversation Flow Analyzer)', () => {
    it('should analyze conversation flow and recommend next question', async () => {
      const res = await request(app)
        .post('/api/v1/assistant/admin/analyze')
        .set('Cookie', cookies)
        .send({
          transcript: [
            { role: 'user', text: 'I want to start investing' },
            { role: 'assistant', text: 'Great! Let me help you with investment planning.' },
          ],
          appState: {
            missingFields: ['monthlyInvestableAmount', 'riskTolerance', 'age'],
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.intentSummary).toBeDefined();
      expect(res.body.data.conversationStage).toBeDefined();
      expect(res.body.data.language).toBeDefined();
      expect(res.body.data.nextStep).toBeDefined();
      expect(res.body.data.questions).toBeDefined();
    });

    it('should detect Hinglish language from transcript', async () => {
      const res = await request(app)
        .post('/api/v1/assistant/admin/analyze')
        .set('Cookie', cookies)
        .send({
          transcript: [
            { role: 'user', text: 'Mujhe investment karna hai' },
            { role: 'assistant', text: 'Sure, I can help you with that.' },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.language.recommended).toMatch(/Hindi|Hinglish/);
    });

    it('should recommend appropriate agent based on intent', async () => {
      const res = await request(app)
        .post('/api/v1/assistant/admin/analyze')
        .set('Cookie', cookies)
        .send({
          transcript: [
            { role: 'user', text: 'What subscriptions do I have?' },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.nextStep.nextAgent).toBe('subscription');
    });

    it('should add disclaimer suggestion for investment queries', async () => {
      const res = await request(app)
        .post('/api/v1/assistant/admin/analyze')
        .set('Cookie', cookies)
        .send({
          transcript: [
            { role: 'user', text: 'Should I invest in stocks or mutual funds?' },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.adminNotes.disclaimerSuggestion).toBeDefined();
    });
  });

  // =============================================================================
  // EDGE CASES AND ERROR HANDLING
  // =============================================================================
  describe('⚠️ Edge Cases', () => {
    it('should handle ambiguous queries gracefully', async () => {
      const res = await sendQuery('Help me');
      expect(res.status).toBe(200);
      expect(res.body.message.content).toBeDefined();
    });

    it('should handle empty-like queries', async () => {
      const res = await sendQuery('?');
      expect(res.status).toBe(200);
    });

    it('should handle Hindi language queries', async () => {
      const res = await sendQuery('मेरा खर्च कितना है?');
      expect(res.status).toBe(200);
    });

    it('should handle Hinglish queries', async () => {
      const res = await sendQuery('Mera last month ka spending kitna hai?');
      expect(res.status).toBe(200);
    });

    it('should suggest follow-ups for unclear intent', async () => {
      const res = await sendQuery('money');
      expect(res.status).toBe(200);
      expect(res.body.suggestions).toBeDefined();
    });

    it('should handle queries with specific amounts in Indian format', async () => {
      const res = await sendQuery('Can I afford a purchase of ₹1,50,000?');
      expect(res.status).toBe(200);
    });

    it('should handle date-specific queries', async () => {
      const res = await sendQuery('Show my spending from January 2024');
      expect(res.status).toBe(200);
    });
  });

  // =============================================================================
  // CROSS-AGENT SCENARIOS
  // =============================================================================
  describe('🔗 Cross-Agent Scenarios', () => {
    it('should handle multi-step financial planning conversation', async () => {
      // Step 1: Check spending
      const res1 = await sendQuery('How much did I spend last month?');
      expect(res1.status).toBe(200);

      // Step 2: Find savings
      const res2 = await sendQuery('Where can I save money?');
      expect(res2.status).toBe(200);

      // Step 3: Create plan
      const res3 = await sendQuery('Create a savings plan');
      expect(res3.status).toBe(200);

      // Step 4: Project future
      const res4 = await sendQuery('What will I spend next month?');
      expect(res4.status).toBe(200);
    });

    it('should handle investment + subscription review flow', async () => {
      // Check subscriptions first
      const res1 = await sendQuery('Show my subscriptions');
      expect(res1.status).toBe(200);

      // Then ask about investing the saved amount
      const res2 = await sendQuery('If I cancel Netflix, how should I invest the savings?');
      expect(res2.status).toBe(200);
    });
  });

  // =============================================================================
  // RESPONSE QUALITY CHECKS
  // =============================================================================
  describe('✅ Response Quality', () => {
    it('should include INR currency formatting', async () => {
      const res = await sendQuery('How much did I spend last month?');
      expect(res.body.message.content).toMatch(/₹|Rs\.?|INR/i);
    });

    it('should provide actionable suggestions', async () => {
      const res = await sendQuery('How can I improve my finances?');
      expect(res.body.suggestions).toBeDefined();
      expect(res.body.suggestions.length).toBeGreaterThan(0);
    });

    it('should include disclaimers for investment advice', async () => {
      const res = await sendQuery('Where should I invest ₹50,000?');
      expect(res.body.message.content).toMatch(/disclaimer|advice|SEBI|consult|risk/i);
    });
  });
});

// =============================================================================
// SAMPLE QUERIES REFERENCE (for manual testing)
// =============================================================================
/**
 * SAMPLE QUERIES FOR EACH AGENT:
 * 
 * 📊 DATA ANALYST:
 * - "How much did I spend last month?"
 * - "Show my spending by category"
 * - "What were my biggest expenses?"
 * - "Compare this month vs last month"
 * 
 * 💰 COST SAVING:
 * - "How can I save money?"
 * - "Where am I wasting money?"
 * - "Find savings opportunities"
 * 
 * 📋 COST OPTIMIZATION:
 * - "Create a budget plan"
 * - "Give me weekly savings goals"
 * - "Create an action plan"
 * 
 * 🔮 FORECAST:
 * - "What will I spend next month?"
 * - "Forecast spending for 3 months"
 * - "Predict my future expenses"
 * 
 * 🎯 GOAL:
 * - "Can I afford a ₹10,000 purchase?"
 * - "How long to save ₹50,000?"
 * - "When can I buy a laptop?"
 * 
 * 🔄 SCENARIO:
 * - "What if I reduce dining by 20%?"
 * - "What happens if I cancel Netflix?"
 * - "Simulate saving ₹5000 more"
 * 
 * 👨‍💼 ADVISOR:
 * - "Give me financial advice"
 * - "What's my financial health score?"
 * - "What should my emergency fund be?"
 * 
 * 📏 BENCHMARK:
 * - "Am I spending too much on food?"
 * - "How do I compare to others?"
 * - "Is my savings rate good?"
 * 
 * 💹 INVESTMENT:
 * - "Where should I invest ₹25,000/month?"
 * - "Suggest investment allocation"
 * - "What returns from SIP in 7 years?"
 * - "What are the best mutual funds?" (explains limitations)
 * 
 * 📱 SUBSCRIPTION:
 * - "Show my subscriptions"
 * - "What recurring payments do I have?"
 * - "Which subscriptions can I cancel?"
 * - "When is my Netflix renewal?"
 * 
 * 🎛️ ADMIN (API only):
 * - POST /api/v1/assistant/admin/analyze
 * - Analyzes conversation flow
 * - Recommends next question
 * - Detects language preference
 */
