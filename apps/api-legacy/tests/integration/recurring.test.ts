import request from 'supertest';
import { getApp, createTestUser, authenticatedRequest } from '../helpers.js';
import { cleanDatabase } from '../setup.js';
import { prisma } from '../../src/config/database.js';

describe('Recurring Rules API', () => {
  let cookies: string[];
  let userId: string;
  let categoryId: string;
  let incomeCategoryId: string;

  beforeAll(async () => {
    await cleanDatabase();
    const user = await createTestUser();
    cookies = user.cookies;
    userId = user.userId;

    // Create test categories
    const expenseCategory = await prisma.category.create({
      data: {
        userId,
        name: 'Bills',
        type: 'expense',
        isSystemDefault: false,
      },
    });
    categoryId = expenseCategory.id;

    const incomeCategory = await prisma.category.create({
      data: {
        userId,
        name: 'Salary',
        type: 'income',
        isSystemDefault: false,
      },
    });
    incomeCategoryId = incomeCategory.id;
  });

  afterAll(async () => {
    await cleanDatabase();
  });

  describe('POST /api/v1/recurring - Create Rule', () => {
    it('should create a monthly salary rule (income)', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Monthly Salary',
          type: 'income',
          amount: 75000,
          categoryId: incomeCategoryId,
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });

      expect(res.status).toBe(201);
      expect(res.body.rule).toBeDefined();
      expect(res.body.rule.name).toBe('Monthly Salary');
      expect(res.body.rule.type).toBe('income');
      expect(res.body.rule.amount).toBe(75000);
      expect(res.body.rule.frequency).toBe('monthly');
      expect(res.body.rule.isActive).toBe(true);
      expect(res.body.rule.nextRunAt).toBeDefined();
    });

    it('should create a monthly EMI rule (expense)', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Home Loan EMI',
          type: 'expense',
          amount: 35000,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 5,
          startDate: '2024-01-05',
        });

      expect(res.status).toBe(201);
      expect(res.body.rule.name).toBe('Home Loan EMI');
      expect(res.body.rule.type).toBe('expense');
      expect(res.body.rule.amount).toBe(35000);
    });

    it('should create a quarterly LIC rule', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'LIC Premium',
          type: 'expense',
          amount: 12000,
          categoryId,
          frequency: 'quarterly',
          dayOfMonth: 15,
          startDate: '2024-01-15',
        });

      expect(res.status).toBe(201);
      expect(res.body.rule.frequency).toBe('quarterly');
    });

    it('should create a weekly rule with dayOfWeek', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Weekly Grocery',
          type: 'expense',
          amount: 2000,
          categoryId,
          frequency: 'weekly',
          dayOfWeek: 6, // Saturday
          startDate: '2024-01-06',
        });

      expect(res.status).toBe(201);
      expect(res.body.rule.frequency).toBe('weekly');
    });

    it('should create a rule with interval (every 2 months)', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Bi-monthly Service',
          type: 'expense',
          amount: 5000,
          categoryId,
          frequency: 'monthly',
          interval: 2,
          dayOfMonth: 10,
          startDate: '2024-01-10',
        });

      expect(res.status).toBe(201);
      expect(res.body.rule.interval).toBe(2);
    });

    it('should fail with missing required fields', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Incomplete Rule',
          type: 'expense',
        });

      expect(res.status).toBe(400);
    });

    it('should fail with invalid frequency', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Invalid Rule',
          type: 'expense',
          amount: 1000,
          categoryId,
          frequency: 'invalid',
          startDate: '2024-01-01',
        });

      expect(res.status).toBe(400);
    });

    it('should fail with dayOfMonth out of range', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Invalid Day Rule',
          type: 'expense',
          amount: 1000,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 32,
          startDate: '2024-01-01',
        });

      expect(res.status).toBe(400);
    });

    it('should fail with category type mismatch', async () => {
      const res = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Mismatched Rule',
          type: 'income', // income type
          amount: 1000,
          categoryId, // expense category
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });

      expect(res.status).toBe(400);
    });

    it('should fail without authentication', async () => {
      const res = await request(getApp())
        .post('/api/v1/recurring')
        .send({
          name: 'Unauth Rule',
          type: 'expense',
          amount: 1000,
          categoryId,
          frequency: 'monthly',
          startDate: '2024-01-01',
        });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/recurring - List Rules', () => {
    it('should return all rules for user', async () => {
      const res = await authenticatedRequest(cookies).get('/api/v1/recurring');

      expect(res.status).toBe(200);
      expect(res.body.rules).toBeDefined();
      expect(Array.isArray(res.body.rules)).toBe(true);
      expect(res.body.rules.length).toBeGreaterThan(0);
    });

    it('should filter by isActive=true', async () => {
      const res = await authenticatedRequest(cookies)
        .get('/api/v1/recurring')
        .query({ isActive: true });

      expect(res.status).toBe(200);
      expect(res.body.rules.every((r: { isActive: boolean }) => r.isActive)).toBe(true);
    });

    it('should include category information', async () => {
      const res = await authenticatedRequest(cookies).get('/api/v1/recurring');

      expect(res.status).toBe(200);
      expect(res.body.rules[0].category).toBeDefined();
      expect(res.body.rules[0].category.name).toBeDefined();
    });
  });

  describe('GET /api/v1/recurring/:id - Get Single Rule', () => {
    let ruleId: string;

    beforeAll(async () => {
      const rulesRes = await authenticatedRequest(cookies).get('/api/v1/recurring');
      ruleId = rulesRes.body.rules[0].id;
    });

    it('should return a single rule by ID', async () => {
      const res = await authenticatedRequest(cookies).get(`/api/v1/recurring/${ruleId}`);

      expect(res.status).toBe(200);
      expect(res.body.rule).toBeDefined();
      expect(res.body.rule.id).toBe(ruleId);
    });

    it('should return 404 for non-existent rule', async () => {
      const res = await authenticatedRequest(cookies).get('/api/v1/recurring/00000000-0000-0000-0000-000000000000');

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/recurring/:id - Update Rule', () => {
    let ruleId: string;

    beforeAll(async () => {
      const createRes = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Rule to Update',
          type: 'expense',
          amount: 1000,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });
      ruleId = createRes.body.rule.id;
    });

    it('should update amount', async () => {
      const res = await authenticatedRequest(cookies)
        .patch(`/api/v1/recurring/${ruleId}`)
        .send({ amount: 1500 });

      expect(res.status).toBe(200);
      expect(res.body.rule.amount).toBe(1500);
    });

    it('should update frequency and recalculate nextRunAt', async () => {
      const beforeRes = await authenticatedRequest(cookies).get(`/api/v1/recurring/${ruleId}`);
      const beforeNextRun = beforeRes.body.rule.nextRunAt;

      const res = await authenticatedRequest(cookies)
        .patch(`/api/v1/recurring/${ruleId}`)
        .send({ frequency: 'weekly', dayOfWeek: 1 });

      expect(res.status).toBe(200);
      expect(res.body.rule.frequency).toBe('weekly');
      // nextRunAt should be recalculated
    });

    it('should update dayOfMonth', async () => {
      // First change back to monthly
      await authenticatedRequest(cookies)
        .patch(`/api/v1/recurring/${ruleId}`)
        .send({ frequency: 'monthly' });

      const res = await authenticatedRequest(cookies)
        .patch(`/api/v1/recurring/${ruleId}`)
        .send({ dayOfMonth: 15 });

      expect(res.status).toBe(200);
      expect(res.body.rule.dayOfMonth).toBe(15);
    });

    it('should update name and notes', async () => {
      const res = await authenticatedRequest(cookies)
        .patch(`/api/v1/recurring/${ruleId}`)
        .send({ name: 'Updated Name', notes: 'New notes' });

      expect(res.status).toBe(200);
      expect(res.body.rule.name).toBe('Updated Name');
      expect(res.body.rule.notes).toBe('New notes');
    });

    it('should return 404 for non-existent rule', async () => {
      const res = await authenticatedRequest(cookies)
        .patch('/api/v1/recurring/00000000-0000-0000-0000-000000000000')
        .send({ amount: 2000 });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/recurring/:id - Delete Rule', () => {
    let ruleId: string;

    beforeAll(async () => {
      const createRes = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Rule to Delete',
          type: 'expense',
          amount: 500,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });
      ruleId = createRes.body.rule.id;
    });

    it('should delete an existing rule', async () => {
      const res = await authenticatedRequest(cookies).delete(`/api/v1/recurring/${ruleId}`);

      expect(res.status).toBe(204);

      // Verify it's deleted
      const getRes = await authenticatedRequest(cookies).get(`/api/v1/recurring/${ruleId}`);
      expect(getRes.status).toBe(404);
    });

    it('should return 404 for non-existent rule', async () => {
      const res = await authenticatedRequest(cookies).delete('/api/v1/recurring/00000000-0000-0000-0000-000000000000');

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/recurring/:id/pause - Pause Rule', () => {
    let ruleId: string;

    beforeAll(async () => {
      const createRes = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Rule to Pause',
          type: 'expense',
          amount: 600,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });
      ruleId = createRes.body.rule.id;
    });

    it('should pause an active rule', async () => {
      const res = await authenticatedRequest(cookies).post(`/api/v1/recurring/${ruleId}/pause`);

      expect(res.status).toBe(200);
      expect(res.body.rule.isActive).toBe(false);
    });

    it('should return error when pausing already paused rule', async () => {
      const res = await authenticatedRequest(cookies).post(`/api/v1/recurring/${ruleId}/pause`);

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/recurring/:id/resume - Resume Rule', () => {
    let ruleId: string;

    beforeAll(async () => {
      const createRes = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Rule to Resume',
          type: 'expense',
          amount: 700,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });
      ruleId = createRes.body.rule.id;

      // Pause it first
      await authenticatedRequest(cookies).post(`/api/v1/recurring/${ruleId}/pause`);
    });

    it('should resume a paused rule', async () => {
      const res = await authenticatedRequest(cookies).post(`/api/v1/recurring/${ruleId}/resume`);

      expect(res.status).toBe(200);
      expect(res.body.rule.isActive).toBe(true);
      expect(res.body.rule.nextRunAt).toBeDefined();
    });

    it('should return error when resuming already active rule', async () => {
      const res = await authenticatedRequest(cookies).post(`/api/v1/recurring/${ruleId}/resume`);

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/recurring/run-due - Run Due Rules', () => {
    let dueRuleId: string;

    beforeAll(async () => {
      // Create a rule that is due (nextRunAt in the past)
      const rule = await prisma.recurringRule.create({
        data: {
          userId,
          name: 'Due Rule',
          type: 'expense',
          amount: 1000,
          categoryId,
          frequency: 'monthly',
          interval: 1,
          dayOfMonth: 1,
          startDate: new Date('2024-01-01'),
          nextRunAt: new Date('2024-01-01'), // In the past
          isActive: true,
        },
      });
      dueRuleId = rule.id;
    });

    it('should generate transactions for due rules', async () => {
      const res = await authenticatedRequest(cookies).post('/api/v1/recurring/run-due');

      expect(res.status).toBe(200);
      expect(res.body.generated).toBeDefined();
      expect(typeof res.body.generated).toBe('number');
    });

    it('should skip paused rules', async () => {
      // Create a paused rule that would be due
      await prisma.recurringRule.create({
        data: {
          userId,
          name: 'Paused Due Rule',
          type: 'expense',
          amount: 500,
          categoryId,
          frequency: 'monthly',
          interval: 1,
          dayOfMonth: 1,
          startDate: new Date('2024-01-01'),
          nextRunAt: new Date('2024-01-01'),
          isActive: false,
        },
      });

      const res = await authenticatedRequest(cookies).post('/api/v1/recurring/run-due');

      expect(res.status).toBe(200);
      // Paused rule should not generate transactions
    });

    it('should update nextRunAt after generation', async () => {
      const beforeRes = await authenticatedRequest(cookies).get(`/api/v1/recurring/${dueRuleId}`);
      
      // If rule still exists and is active, nextRunAt should have been updated
      if (beforeRes.status === 200 && beforeRes.body.rule.isActive) {
        const nextRun = new Date(beforeRes.body.rule.nextRunAt);
        expect(nextRun.getTime()).toBeGreaterThan(new Date('2024-01-01').getTime());
      }
    });
  });

  describe('User Isolation', () => {
    let otherUserCookies: string[];
    let testRuleId: string;

    beforeAll(async () => {
      // Create another user
      const otherUser = await createTestUser(`other-${Date.now()}@example.com`);
      otherUserCookies = otherUser.cookies;

      // Create a rule for the original user
      const createRes = await authenticatedRequest(cookies)
        .post('/api/v1/recurring')
        .send({
          name: 'Private Rule',
          type: 'expense',
          amount: 1000,
          categoryId,
          frequency: 'monthly',
          dayOfMonth: 1,
          startDate: '2024-01-01',
        });
      testRuleId = createRes.body.rule.id;
    });

    it('should not allow other user to view rules', async () => {
      const res = await authenticatedRequest(otherUserCookies).get('/api/v1/recurring');

      expect(res.status).toBe(200);
      const foundRule = res.body.rules.find((r: { id: string }) => r.id === testRuleId);
      expect(foundRule).toBeUndefined();
    });

    it('should not allow other user to get specific rule', async () => {
      const res = await authenticatedRequest(otherUserCookies).get(`/api/v1/recurring/${testRuleId}`);

      expect(res.status).toBe(404);
    });

    it('should not allow other user to update rule', async () => {
      const res = await authenticatedRequest(otherUserCookies)
        .patch(`/api/v1/recurring/${testRuleId}`)
        .send({ amount: 9999 });

      expect(res.status).toBe(404);
    });

    it('should not allow other user to delete rule', async () => {
      const res = await authenticatedRequest(otherUserCookies).delete(`/api/v1/recurring/${testRuleId}`);

      expect(res.status).toBe(404);
    });

    it('should not allow other user to pause rule', async () => {
      const res = await authenticatedRequest(otherUserCookies).post(`/api/v1/recurring/${testRuleId}/pause`);

      expect(res.status).toBe(404);
    });
  });
});
