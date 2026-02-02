import request from 'supertest';
import { Express } from 'express';
import { getApp, createTestUser } from '../helpers';
import { cleanDatabase } from '../setup';

describe('Categories API', () => {
  let app: Express;
  let cookies: string[];

  beforeAll(async () => {
    app = getApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
    const testUser = await createTestUser();
    cookies = testUser.cookies;
  });

  describe('GET /api/v1/categories', () => {
    it('should return user categories including defaults', async () => {
      const res = await request(app)
        .get('/api/v1/categories')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.categories).toBeDefined();
      expect(Array.isArray(res.body.categories)).toBe(true);
      expect(res.body.categories.length).toBeGreaterThan(0);
    });

    it('should filter categories by type', async () => {
      const res = await request(app)
        .get('/api/v1/categories?type=expense')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.categories.every((c: { type: string }) => c.type === 'expense')).toBe(true);
    });

    it('should reject unauthenticated requests', async () => {
      const res = await request(app).get('/api/v1/categories');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/categories', () => {
    it('should create a new category', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Test Category', type: 'expense' });

      expect(res.status).toBe(201);
      expect(res.body.category.name).toBe('Test Category');
      expect(res.body.category.type).toBe('expense');
      expect(res.body.category.isSystemDefault).toBe(false);
    });

    it('should reject duplicate category name for same type', async () => {
      await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Duplicate', type: 'expense' });

      const res = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Duplicate', type: 'expense' });

      expect(res.status).toBe(409);
    });

    it('should allow same name for different types', async () => {
      await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Salary', type: 'expense' });

      const res = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Salary', type: 'income' });

      expect(res.status).toBe(201);
    });
  });

  describe('PATCH /api/v1/categories/:id', () => {
    it('should update category name', async () => {
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Original', type: 'expense' });

      const res = await request(app)
        .patch(`/api/v1/categories/${createRes.body.category.id}`)
        .set('Cookie', cookies)
        .send({ name: 'Updated' });

      expect(res.status).toBe(200);
      expect(res.body.category.name).toBe('Updated');
    });
  });

  describe('DELETE /api/v1/categories/:id', () => {
    it('should delete category without transactions', async () => {
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'To Delete', type: 'expense' });

      const res = await request(app)
        .delete(`/api/v1/categories/${createRes.body.category.id}`)
        .set('Cookie', cookies);

      expect(res.status).toBe(204);
    });
  });

  describe('User isolation', () => {
    it('should not access other user categories', async () => {
      // Create category with first user
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', cookies)
        .send({ name: 'Private Category', type: 'expense' });

      // Create second user
      const user2 = await createTestUser(app, 'user2@test.com');

      // Try to access first user's category
      const res = await request(app)
        .get(`/api/v1/categories/${createRes.body.category.id}`)
        .set('Cookie', user2.cookies);

      expect(res.status).toBe(404);
    });
  });
});
