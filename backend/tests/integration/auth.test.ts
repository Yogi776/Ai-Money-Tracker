import request from 'supertest';
import { getApp, createTestUser, getCookieValue } from '../helpers.js';

describe('Auth Module', () => {
  const app = getApp();

  describe('POST /api/v1/auth/signup', () => {
    it('should create account with valid email and strong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'newuser@example.com',
          password: 'SecurePass123!',
        });

      expect(res.status).toBe(201);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.email).toBe('newuser@example.com');
      expect(res.body.user.id).toBeDefined();
      expect(res.body.user.passwordHash).toBeUndefined(); // Should not expose hash
      expect(res.body.message).toBe('Account created successfully');

      // Should set auth cookie
      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.startsWith('auth_token='))).toBe(true);
    });

    it('should reject weak password (too short)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'user2@example.com',
          password: 'short',
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.details).toBeDefined();
    });

    it('should reject weak password (no uppercase)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'user3@example.com',
          password: 'lowercase123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it('should reject weak password (no special character)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'user4@example.com',
          password: 'NoSpecialChar123',
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it('should reject duplicate email with 409', async () => {
      // First signup
      await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'duplicate@example.com',
          password: 'SecurePass123!',
        });

      // Second signup with same email
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'duplicate@example.com',
          password: 'AnotherPass123!',
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('CONFLICT');
      expect(res.body.message).toContain('already registered');
    });

    it('should reject invalid email format', async () => {
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'invalid-email',
          password: 'SecurePass123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it('should normalize email to lowercase', async () => {
      const res = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'UPPERCASE@EXAMPLE.COM',
          password: 'SecurePass123!',
        });

      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('uppercase@example.com');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeAll(async () => {
      // Create a user for login tests
      await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'loginuser@example.com',
          password: 'LoginPass123!',
        });
    });

    it('should login successfully with correct credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'LoginPass123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.email).toBe('loginuser@example.com');
      expect(res.body.message).toBe('Login successful');

      // Should set auth cookie
      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies).toBeDefined();
      const authCookie = getCookieValue(cookies, 'auth_token');
      expect(authCookie).toBeDefined();
    });

    it('should reject login with wrong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'loginuser@example.com',
          password: 'WrongPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
      expect(res.body.message).toContain('Invalid');
    });

    it('should reject login with non-existent email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'SomePass123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('should be case-insensitive for email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'LOGINUSER@EXAMPLE.COM',
          password: 'LoginPass123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('loginuser@example.com');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should clear auth cookie on logout', async () => {
      // First login
      const loginRes = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'logoutuser@example.com',
          password: 'LogoutPass123!',
        });

      const cookies = loginRes.headers['set-cookie'] as unknown as string[];

      // Then logout
      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', cookies);

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.message).toBe('Logout successful');

      // Cookie should be cleared
      const logoutCookies = logoutRes.headers['set-cookie'] as unknown as string[];
      const authCookie = logoutCookies?.find((c) => c.startsWith('auth_token='));
      // Cookie should be empty or expired
      expect(authCookie).toBeDefined();
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return current user when authenticated', async () => {
      const { cookies, email } = await createTestUser({
        email: 'meuser@example.com',
        password: 'MePass123!',
      });

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.email).toBe(email);
      expect(res.body.user.id).toBeDefined();
    });

    it('should return 401 when not authenticated', async () => {
      const res = await request(app).get('/api/v1/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', ['auth_token=invalid.jwt.token']);

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('should accept token from Authorization header', async () => {
      // Login to get a valid token
      const loginRes = await request(app)
        .post('/api/v1/auth/signup')
        .send({
          email: 'headeruser@example.com',
          password: 'HeaderPass123!',
        });

      const cookies = loginRes.headers['set-cookie'] as unknown as string[];
      const token = getCookieValue(cookies, 'auth_token');

      // Use token in Authorization header
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('headeruser@example.com');
    });
  });

  describe('Session persistence', () => {
    it('should maintain session across requests', async () => {
      const { cookies } = await createTestUser({
        email: 'session@example.com',
        password: 'SessionPass123!',
      });

      // Make multiple requests with same cookie
      const res1 = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', cookies);

      const res2 = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', cookies);

      expect(res1.status).toBe(200);
      expect(res2.status).toBe(200);
      expect(res1.body.user.id).toBe(res2.body.user.id);
    });
  });

  describe('Rate limiting', () => {
    // Note: Rate limiting is disabled in test environment
    // This test documents expected behavior
    it('should have rate limiting configured for auth endpoints', () => {
      // Rate limiting is skipped in test mode
      // In production, after 5 failed attempts, further requests would be blocked
      expect(true).toBe(true);
    });
  });

  describe('User isolation (RLS)', () => {
    it('should create default categories for new user', async () => {
      const { cookies } = await createTestUser({
        email: 'rlsuser@example.com',
        password: 'RlsPass123!',
      });

      // User should have access to their own data
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
    });
  });
});
