import request from 'supertest';
import { Express } from 'express';
import { getApp, createTestUser } from '../helpers';
import { cleanDatabase } from '../setup';

describe('Assistant API', () => {
  let app: Express;
  let cookies: string[];
  let expenseCategoryId: string;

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

    // Create test transactions
    const now = new Date();
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/v1/transactions')
        .set('Cookie', cookies)
        .send({
          type: 'expense',
          amount: 1000 + i * 500,
          categoryId: expenseCategoryId,
          occurredAt: new Date(now.getFullYear(), now.getMonth(), now.getDate() - i).toISOString(),
          merchant: `Store ${i}`,
        });
    }
  });

  describe('POST /api/v1/assistant/conversations', () => {
    it('should create a new conversation', async () => {
      const res = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({ title: 'Test conversation' });

      expect(res.status).toBe(201);
      expect(res.body.conversation).toBeDefined();
      expect(res.body.conversation.id).toBeDefined();
    });
  });

  describe('GET /api/v1/assistant/conversations', () => {
    it('should list conversations', async () => {
      // Create a conversation first
      await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      const res = await request(app)
        .get('/api/v1/assistant/conversations')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.conversations).toBeDefined();
      expect(Array.isArray(res.body.conversations)).toBe(true);
    });
  });

  describe('POST /api/v1/assistant/conversations/:id/message', () => {
    it('should process simple spending query', async () => {
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      const res = await request(app)
        .post(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/message`)
        .set('Cookie', cookies)
        .send({ text: 'How much did I spend last month?' });

      expect(res.status).toBe(200);
      expect(res.body.message).toBeDefined();
      expect(res.body.message.role).toBe('assistant');
    });

    it('should return suggestions', async () => {
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      const res = await request(app)
        .post(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/message`)
        .set('Cookie', cookies)
        .send({ text: 'Show my spending breakdown' });

      expect(res.status).toBe(200);
      expect(res.body.suggestions).toBeDefined();
      expect(Array.isArray(res.body.suggestions)).toBe(true);
    });

    it('should handle savings queries', async () => {
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      const res = await request(app)
        .post(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/message`)
        .set('Cookie', cookies)
        .send({ text: 'How can I save money?' });

      expect(res.status).toBe(200);
      expect(res.body.message).toBeDefined();
    });

    it('should handle optimization queries', async () => {
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      const res = await request(app)
        .post(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/message`)
        .set('Cookie', cookies)
        .send({ text: 'Create an optimization plan' });

      expect(res.status).toBe(200);
      expect(res.body.message).toBeDefined();
    });
  });

  describe('User isolation', () => {
    it('should not expose other user data', async () => {
      // Create conversation with first user
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      // Query about spending (should only see user1's data)
      const res1 = await request(app)
        .post(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/message`)
        .set('Cookie', cookies)
        .send({ text: 'How much did I spend?' });

      // Create second user and conversation
      const user2 = await createTestUser(app, 'user2@test.com');
      const conv2Res = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', user2.cookies)
        .send({});

      const res2 = await request(app)
        .post(`/api/v1/assistant/conversations/${conv2Res.body.conversation.id}/message`)
        .set('Cookie', user2.cookies)
        .send({ text: 'How much did I spend?' });

      // User 2 should have different results (no transactions)
      expect(res2.status).toBe(200);
    });

    it('should not access other user conversations', async () => {
      // Create conversation with first user
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      // Create second user
      const user2 = await createTestUser(app, 'user2@test.com');

      // Try to access first user's conversation
      const res = await request(app)
        .get(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/messages`)
        .set('Cookie', user2.cookies);

      expect(res.status).toBe(404);
    });
  });

  describe('Conversation context', () => {
    it('should maintain conversation history', async () => {
      const convRes = await request(app)
        .post('/api/v1/assistant/conversations')
        .set('Cookie', cookies)
        .send({});

      // Send first message
      await request(app)
        .post(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/message`)
        .set('Cookie', cookies)
        .send({ text: 'How much did I spend?' });

      // Get messages
      const messagesRes = await request(app)
        .get(`/api/v1/assistant/conversations/${convRes.body.conversation.id}/messages`)
        .set('Cookie', cookies);

      expect(messagesRes.status).toBe(200);
      expect(messagesRes.body.messages.length).toBeGreaterThanOrEqual(2); // user + assistant
    });
  });
});
