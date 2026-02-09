/**
 * Integration tests for Forecast Module
 * Tests API endpoints for forecasting functionality
 */

import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { createTestUser, cleanupTestData, loginTestUser } from '../helpers.js';

describe('Forecast API', () => {
  let authCookie: string;
  let userId: string;

  beforeAll(async () => {
    // Create test user and login
    const user = await createTestUser('forecast-test@example.com', 'testPassword123!');
    userId = user.id;
    authCookie = await loginTestUser(app, 'forecast-test@example.com', 'testPassword123!');

    // Create some test categories
    const category = await prisma.category.create({
      data: {
        userId,
        name: 'Test Food',
        type: 'expense',
      },
    });

    // Create test transactions spanning 6 months
    const now = new Date();
    const transactions = [];
    
    for (let monthOffset = 5; monthOffset >= 0; monthOffset--) {
      const date = new Date(now.getFullYear(), now.getMonth() - monthOffset, 15);
      // Add some variation to make forecasting interesting
      const baseAmount = 10000 + (Math.random() * 2000 - 1000);
      
      transactions.push({
        userId,
        type: 'expense' as const,
        amount: baseAmount,
        currency: 'INR',
        occurredAt: date,
        categoryId: category.id,
        merchant: 'Test Merchant',
      });
    }

    await prisma.transaction.createMany({
      data: transactions,
    });
  });

  afterAll(async () => {
    await cleanupTestData(userId);
  });

  describe('POST /api/v1/forecast/run', () => {
    it('should generate a new forecast', async () => {
      const response = await request(app)
        .post('/api/v1/forecast/run')
        .set('Cookie', authCookie)
        .expect(201);

      expect(response.body).toHaveProperty('forecast');
      expect(response.body.forecast).toHaveProperty('totalPredicted');
      expect(response.body.forecast).toHaveProperty('confidence');
      expect(response.body.forecast).toHaveProperty('byCategory');
      expect(typeof response.body.forecast.totalPredicted).toBe('number');
      expect(response.body.forecast.totalPredicted).toBeGreaterThan(0);
    });

    it('should accept target month parameter', async () => {
      const response = await request(app)
        .post('/api/v1/forecast/run')
        .query({ month: '2026-03' })
        .set('Cookie', authCookie)
        .expect(201);

      expect(response.body).toHaveProperty('forecast');
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/v1/forecast/run')
        .expect(401);
    });
  });

  describe('GET /api/v1/forecast/latest', () => {
    it('should return the latest forecast', async () => {
      // First generate a forecast
      await request(app)
        .post('/api/v1/forecast/run')
        .set('Cookie', authCookie);

      const response = await request(app)
        .get('/api/v1/forecast/latest')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('forecast');
      expect(response.body.forecast).not.toBeNull();
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/forecast/latest')
        .expect(401);
    });
  });

  describe('GET /api/v1/forecast/analysis', () => {
    it('should return full AI analysis', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/analysis')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('analysis');
      expect(response.body.analysis).toHaveProperty('forecast');
      expect(response.body.analysis).toHaveProperty('insights');
      expect(response.body.analysis).toHaveProperty('summary');
      expect(Array.isArray(response.body.analysis.insights)).toBe(true);
    });

    it('should respect includeRecommendations parameter', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/analysis')
        .query({ includeRecommendations: true })
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body.analysis).toHaveProperty('recommendations');
      expect(Array.isArray(response.body.analysis.recommendations)).toBe(true);
    });
  });

  describe('GET /api/v1/forecast/insights', () => {
    it('should return forecast insights', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/insights')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('insights');
      expect(response.body).toHaveProperty('forecast');
      expect(Array.isArray(response.body.insights)).toBe(true);
    });
  });

  describe('GET /api/v1/forecast/recommendations', () => {
    it('should return budget recommendations', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/recommendations')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('recommendation');
      expect(response.body.recommendation).toHaveProperty('recommendedBudget');
      expect(response.body.recommendation).toHaveProperty('byCategory');
      expect(response.body.recommendation).toHaveProperty('savingsTarget');
      expect(typeof response.body.recommendation.recommendedBudget).toBe('number');
    });
  });

  describe('GET /api/v1/forecast/explain', () => {
    it('should return natural language explanation', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/explain')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('explanation');
      expect(typeof response.body.explanation).toBe('string');
      expect(response.body.explanation.length).toBeGreaterThan(100);
    });
  });

  describe('GET /api/v1/forecast/history', () => {
    it('should return forecast history', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/history')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('forecasts');
      expect(response.body).toHaveProperty('count');
      expect(Array.isArray(response.body.forecasts)).toBe(true);
    });

    it('should respect limit parameter', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/history')
        .query({ limit: 2 })
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body.forecasts.length).toBeLessThanOrEqual(2);
    });
  });

  describe('GET /api/v1/forecast/seasonality', () => {
    it('should return seasonality analysis', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/seasonality')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('seasonality');
      expect(response.body).toHaveProperty('monthlyPatterns');
      expect(response.body.seasonality).toHaveProperty('hasSeasonality');
      expect(typeof response.body.seasonality.hasSeasonality).toBe('boolean');
    });
  });

  describe('GET /api/v1/forecast/anomalies', () => {
    it('should return anomaly analysis', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/anomalies')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('anomalies');
      expect(response.body.anomalies).toHaveProperty('anomalies');
      expect(response.body.anomalies).toHaveProperty('hasSignificantAnomalies');
      expect(response.body.anomalies).toHaveProperty('riskLevel');
    });
  });

  describe('GET /api/v1/forecast/recurring', () => {
    it('should return recurring-based forecast', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/recurring')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('targetMonth');
      expect(response.body).toHaveProperty('recurringExpenses');
      expect(response.body).toHaveProperty('spendingPattern');
      expect(response.body).toHaveProperty('variableHistory');
    });
  });

  describe('GET /api/v1/forecast/confidence', () => {
    it('should return confidence analysis', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/confidence')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('confidence');
      expect(response.body).toHaveProperty('intervals');
      expect(response.body).toHaveProperty('forecast');
      expect(response.body.confidence).toHaveProperty('overall');
      expect(response.body.confidence).toHaveProperty('factors');
      expect(response.body.confidence).toHaveProperty('level');
    });
  });

  describe('GET /api/v1/forecast/cache-stats', () => {
    it('should return cache statistics', async () => {
      const response = await request(app)
        .get('/api/v1/forecast/cache-stats')
        .set('Cookie', authCookie)
        .expect(200);

      expect(response.body).toHaveProperty('stats');
      expect(response.body).toHaveProperty('hitRate');
      expect(response.body.stats).toHaveProperty('hits');
      expect(response.body.stats).toHaveProperty('misses');
    });
  });

  describe('GET /api/v1/forecast/accuracy/:forecastId', () => {
    it('should return 404 for non-existent forecast', async () => {
      await request(app)
        .get('/api/v1/forecast/accuracy/00000000-0000-0000-0000-000000000000')
        .set('Cookie', authCookie)
        .expect(404);
    });
  });
});

describe('Forecast Caching', () => {
  let authCookie: string;
  let userId: string;

  beforeAll(async () => {
    const user = await createTestUser('forecast-cache-test@example.com', 'testPassword123!');
    userId = user.id;
    authCookie = await loginTestUser(app, 'forecast-cache-test@example.com', 'testPassword123!');

    // Create minimal test data
    const category = await prisma.category.create({
      data: { userId, name: 'Cache Test', type: 'expense' },
    });

    await prisma.transaction.createMany({
      data: [
        { userId, type: 'expense', amount: 1000, categoryId: category.id, occurredAt: new Date() },
        { userId, type: 'expense', amount: 1100, categoryId: category.id, occurredAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        { userId, type: 'expense', amount: 900, categoryId: category.id, occurredAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) },
      ],
    });
  });

  afterAll(async () => {
    await cleanupTestData(userId);
  });

  it('should cache forecast results', async () => {
    // First call - should generate
    const response1 = await request(app)
      .post('/api/v1/forecast/run')
      .set('Cookie', authCookie)
      .expect(201);

    expect(response1.body.cached).toBe(false);

    // Second call - should return cached
    const response2 = await request(app)
      .post('/api/v1/forecast/run')
      .set('Cookie', authCookie)
      .expect(200);

    expect(response2.body.cached).toBe(true);
    expect(response2.body.forecast.totalPredicted).toBe(response1.body.forecast.totalPredicted);
  });
});
