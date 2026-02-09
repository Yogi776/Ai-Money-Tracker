import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// ---------------------------------------------------------------------------
// Custom metrics
// ---------------------------------------------------------------------------
const errorRate = new Rate('errors');
const loginDuration = new Trend('login_duration');
const transactionListDuration = new Trend('transaction_list_duration');
const transactionCreateDuration = new Trend('transaction_create_duration');
const analyticsDuration = new Trend('analytics_duration');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const BASE_URL = __ENV.BASE_URL || 'http://localhost:4002/api/v1';

export const options = {
  stages: [
    { duration: '1m', target: 20 },   // Ramp up
    { duration: '3m', target: 50 },   // Steady state
    { duration: '1m', target: 100 },  // Spike
    { duration: '2m', target: 50 },   // Return to steady
    { duration: '1m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<200', 'p(99)<500'],
    http_req_failed: ['rate<0.01'],
    errors: ['rate<0.05'],
    login_duration: ['p(95)<300'],
    transaction_list_duration: ['p(95)<150'],
    transaction_create_duration: ['p(95)<250'],
    analytics_duration: ['p(95)<500'],
  },
};

// ---------------------------------------------------------------------------
// Setup: create test user
// ---------------------------------------------------------------------------
export function setup() {
  const email = `loadtest-${Date.now()}@test.com`;
  const password = 'LoadTest123!';

  const signupRes = http.post(
    `${BASE_URL}/auth/signup`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  if (signupRes.status !== 201 && signupRes.status !== 200) {
    console.error(`Signup failed: ${signupRes.status} ${signupRes.body}`);
    return {};
  }

  const body = JSON.parse(signupRes.body);
  return {
    accessToken: body.accessToken,
    userId: body.user?.id,
    email,
  };
}

// ---------------------------------------------------------------------------
// Default scenario
// ---------------------------------------------------------------------------
export default function (data) {
  if (!data.accessToken) {
    console.error('No access token available');
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.accessToken}`,
  };

  // -------------------------------------------------------------------------
  // Health check (public)
  // -------------------------------------------------------------------------
  group('Health Check', () => {
    const res = http.get(`${BASE_URL.replace('/api/v1', '')}/health`);
    check(res, { 'health OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.5);

  // -------------------------------------------------------------------------
  // List transactions (GET with pagination)
  // -------------------------------------------------------------------------
  group('List Transactions', () => {
    const start = Date.now();
    const res = http.get(`${BASE_URL}/transactions?limit=20`, { headers });
    transactionListDuration.add(Date.now() - start);
    check(res, { 'transactions listed': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.3);

  // -------------------------------------------------------------------------
  // Create transaction
  // -------------------------------------------------------------------------
  group('Create Transaction', () => {
    const start = Date.now();
    const res = http.post(
      `${BASE_URL}/transactions`,
      JSON.stringify({
        type: 'expense',
        amount: Math.floor(Math.random() * 5000) + 100,
        categoryId: '00000000-0000-0000-0000-000000000001', // placeholder
        occurredAt: new Date().toISOString(),
        merchant: 'Load Test Merchant',
        notes: 'k6 load test transaction',
      }),
      { headers },
    );
    transactionCreateDuration.add(Date.now() - start);
    check(res, { 'transaction created': (r) => r.status === 201 || r.status === 200 });
    errorRate.add(res.status !== 201 && res.status !== 200);
  });

  sleep(0.3);

  // -------------------------------------------------------------------------
  // Analytics summary
  // -------------------------------------------------------------------------
  group('Analytics Summary', () => {
    const start = Date.now();
    const res = http.get(
      `${BASE_URL}/analytics/summary?startDate=${encodeURIComponent(new Date(Date.now() - 30 * 86400000).toISOString())}&endDate=${encodeURIComponent(new Date().toISOString())}`,
      { headers },
    );
    analyticsDuration.add(Date.now() - start);
    check(res, { 'analytics OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.5);

  // -------------------------------------------------------------------------
  // Categories list (frequently cached)
  // -------------------------------------------------------------------------
  group('List Categories', () => {
    const res = http.get(`${BASE_URL}/categories`, { headers });
    check(res, { 'categories listed': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(1);
}

// ---------------------------------------------------------------------------
// Teardown
// ---------------------------------------------------------------------------
export function teardown(data) {
  console.log(`Load test completed. Test user: ${data.email}`);
}
