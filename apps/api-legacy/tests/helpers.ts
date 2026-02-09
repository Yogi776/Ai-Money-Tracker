import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app.js';

let app: Express;

// Get or create app instance
export function getApp(): Express {
  if (!app) {
    app = createApp();
  }
  return app;
}

// Create a test user and return credentials
export async function createTestUser(
  appOrEmail?: Express | string,
  email?: string
): Promise<{ email: string; password: string; cookies: string[]; userId: string }> {
  // Handle both overload patterns
  let actualEmail: string;
  
  if (typeof appOrEmail === 'string') {
    actualEmail = appOrEmail;
  } else if (typeof email === 'string') {
    actualEmail = email;
  } else {
    actualEmail = `test-${Date.now()}@example.com`;
  }
  
  const password = 'TestPassword123!';

  const res = await request(getApp())
    .post('/api/v1/auth/signup')
    .send({ email: actualEmail, password });

  if (res.status !== 201) {
    throw new Error(`Failed to create test user: ${JSON.stringify(res.body)}`);
  }

  const cookies = res.headers['set-cookie'] as unknown as string[];
  const userId = res.body.user?.id || '';

  return { email: actualEmail, password, cookies, userId };
}

// Make authenticated request
export function authenticatedRequest(cookies: string[]): request.Agent {
  const agent = request.agent(getApp());
  
  // Set cookies for the agent
  cookies.forEach((cookie) => {
    const [cookieValue] = cookie.split(';');
    const [name, value] = cookieValue.split('=');
    agent.set('Cookie', `${name}=${value}`);
  });

  return agent;
}

// Extract cookie value
export function getCookieValue(cookies: string[], name: string): string | undefined {
  const cookie = cookies.find((c) => c.startsWith(`${name}=`));
  if (!cookie) return undefined;
  
  const [cookieValue] = cookie.split(';');
  const [, value] = cookieValue.split('=');
  return value;
}

// Wait helper
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
