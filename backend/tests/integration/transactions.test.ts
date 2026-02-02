import request from 'supertest';
import { Express } from 'express';
import { getApp, createTestUser } from '../helpers';
import { cleanDatabase } from '../setup';

describe('Transactions API', () => {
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
  });

  describe('POST /api/v1/transactions', () => {
    it('should create an expense transaction', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 500,
          categoryId: expenseCategoryId,
          occurredAt: new Date().toISOString(),
          merchant: 'Amazon',
          notes: 'Test purchase',
        });

      expect(res.status).toBe(201);
      expect(res.body.transaction.amount).toBe(500);
      expect(res.body.transaction.type).toBe('expense');
      expect(res.body.transaction.merchant).toBe('Amazon');
    });

    it('should create an income transaction (salary)', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'income',
          amount: 50000,
          categoryId: incomeCategoryId,
          occurredAt: new Date().toISOString(),
          merchant: 'Employer',
          notes: 'Monthly salary',
        });

      expect(res.status).toBe(201);
      expect(res.body.transaction.type).toBe('income');
      expect(res.body.transaction.amount).toBe(50000);
    });

    it('should reject negative/zero amount', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: -100,
          categoryId: expenseCategoryId,
          occurredAt: new Date().toISOString(),
        });

      expect(res.status).toBe(400);
    });

    it('should reject invalid category', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 100,
          categoryId: '00000000-0000-0000-0000-000000000000',
          occurredAt: new Date().toISOString(),
        });

      expect(res.status).toBe(400);
    });

    it('should reject mismatched category type', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 100,
          categoryId: incomeCategoryId, // income category for expense
          occurredAt: new Date().toISOString(),
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/transactions', () => {
    beforeEach(async () => {
      // Create some test transactions
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/v1/transactions')
          .set('Cookie', cookies)
          .send({
            type: 'expense',
            amount: 100 * (i + 1),
            categoryId: expenseCategoryId,
            occurredAt: new Date(Date.now() - i * 86400000).toISOString(),
            merchant: `Merchant ${i}`,
          });
      }
    });

    it('should return paginated transactions', async () => {
      const res = await request(app)
        .get('/api/v1/transactions')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.transactions).toBeDefined();
      expect(res.body.pagination).toBeDefined();
      expect(res.body.transactions.length).toBe(5);
    });

    it('should filter by type', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?type=expense')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.transactions.every((t: { type: string }) => t.type === 'expense')).toBe(true);
    });

    it('should filter by amount range', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?minAmount=200&maxAmount=400')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.transactions.every((t: { amount: number }) => t.amount >= 200 && t.amount <= 400)).toBe(true);
    });

    it('should search by keyword', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?q=Merchant 1')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.transactions.length).toBeGreaterThan(0);
    });
  });

  describe('PATCH /api/v1/transactions/:id', () => {
    it('should update transaction', async () => {
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 100,
          categoryId: expenseCategoryId,
          occurredAt: new Date().toISOString(),
        });

      const res = await request(app)
        .patch(`/api/v1/transactions/${createRes.body.transaction.id}`)
        .set('Cookie', cookies)
        .send({ amount: 200, merchant: 'Updated Merchant' });

      expect(res.status).toBe(200);
      expect(res.body.transaction.amount).toBe(200);
      expect(res.body.transaction.merchant).toBe('Updated Merchant');
    });
  });

  describe('DELETE /api/v1/transactions/:id', () => {
    it('should delete transaction', async () => {
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 100,
          categoryId: expenseCategoryId,
          occurredAt: new Date().toISOString(),
        });

      const res = await request(app)
        .delete(`/api/v1/transactions/${createRes.body.transaction.id}`)
        .set('Cookie', cookies);

      expect(res.status).toBe(204);
    });
  });

  describe('User isolation', () => {
    it('should not access other user transactions', async () => {
      // Create transaction with first user
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 100,
          categoryId: expenseCategoryId,
          occurredAt: new Date().toISOString(),
        });

      // Create second user
      const user2 = await createTestUser(app, 'user2@test.com');

      // Try to access first user's transaction
      const res = await request(app)
        .get(`/api/v1/transactions/${createRes.body.transaction.id}`)
        .set('Cookie', user2.cookies);

      expect(res.status).toBe(404);
    });
  });
});
