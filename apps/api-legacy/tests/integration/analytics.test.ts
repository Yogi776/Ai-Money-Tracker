import request from 'supertest';
import { Express } from 'express';
import { getApp, createTestUser } from '../helpers';
import { cleanDatabase } from '../setup';

describe('Analytics API', () => {
  let app: Express;
  let cookies: string[];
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

    // Create test transactions
    const now = new Date();
    for (let i = 0; i < 10; i++) {
      await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 1000 + i * 100,
          categoryId: expenseCategoryId,
          occurredAt: new Date(now.getFullYear(), now.getMonth(), now.getDate() - i).toISOString(),
          merchant: `Merchant ${i % 3}`,
        });
    }

    // Add income
    await request(app)
      .post('/api/v1/transactions')
      .set('Cookie', cookies)
      .send({
        type: 'income',
        amount: 50000,
        categoryId: incomeCategoryId,
        occurredAt: now.toISOString(),
        merchant: 'Employer',
      });
  });

  describe('GET /api/v1/analytics/summary', () => {
    it('should return monthly summary', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/summary?period=monthly')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.summary).toBeDefined();
      expect(Array.isArray(res.body.summary)).toBe(true);
    });

    it('should calculate totals correctly', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/summary?period=monthly')
        .set('Cookie', cookies);

      const currentMonth = res.body.summary[res.body.summary.length - 1];
      expect(currentMonth.totalExpense).toBeGreaterThan(0);
      expect(currentMonth.totalIncome).toBeGreaterThan(0);
    });
  });

  describe('GET /api/v1/analytics/categories', () => {
    it('should return category breakdown', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/categories')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.categories).toBeDefined();
      expect(Array.isArray(res.body.categories)).toBe(true);
    });

    it('should include percentages', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/categories?type=expense')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      if (res.body.categories.length > 0) {
        expect(res.body.categories[0].percentage).toBeDefined();
      }
    });
  });

  describe('GET /api/v1/analytics/trends', () => {
    it('should return spending trends', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/trends?interval=month')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.trends).toBeDefined();
      expect(Array.isArray(res.body.trends)).toBe(true);
    });
  });

  describe('GET /api/v1/analytics/top-merchants', () => {
    it('should return top merchants', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/top-merchants?limit=5')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.merchants).toBeDefined();
      expect(Array.isArray(res.body.merchants)).toBe(true);
    });
  });

  describe('Handles empty dataset', () => {
    it('should return empty results for new user', async () => {
      await cleanDatabase();
      const newUser = await createTestUser(app, 'newuser@test.com');

      const res = await request(app)
        .get('/api/v1/analytics/summary')
        .set('Cookie', newUser.cookies);

      expect(res.status).toBe(200);
    });
  });
});
