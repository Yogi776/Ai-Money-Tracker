/**
 * Stress Test -- k6 Multi-User Scenario
 * -----------------------------------------------------------------------
 * Tests 100 pre-seeded users against the Legacy API under heavy load.
 *
 * Prerequisites:
 *   - Run `make loadtest-seed` to seed 100 users with 1M transactions
 *   - Run `make loadtest-infra` to start the full Docker stack
 *
 * Usage:
 *   k6 run k6/stress-test.js
 *   k6 run --env BASE_URL=http://localhost:4000 k6/stress-test.js
 * -----------------------------------------------------------------------
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// ---------------------------------------------------------------------------
// Custom Metrics
// ---------------------------------------------------------------------------
const errorRate = new Rate('errors');
const loginDuration = new Trend('login_duration', true);
const txListDuration = new Trend('transaction_list_duration', true);
const txCreateDuration = new Trend('transaction_create_duration', true);
const analyticsDuration = new Trend('analytics_duration', true);
const paginationDuration = new Trend('deep_pagination_duration', true);
const filterDuration = new Trend('filter_query_duration', true);
const totalRequests = new Counter('total_requests');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
const API_PREFIX = '/api/v1';
const TOTAL_USERS = 100;

// Pre-build user list
const users = new SharedArray('users', function () {
  const list = [];
  for (let i = 0; i < TOTAL_USERS; i++) {
    list.push({
      email: `loadtest-${String(i).padStart(3, '0')}@test.com`,
      password: 'LoadTest123!',
    });
  }
  return list;
});

// ---------------------------------------------------------------------------
// Scenarios & Stages
// ---------------------------------------------------------------------------
export const options = {
  scenarios: {
    // 60% of traffic: browsing (read-heavy)
    browse: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 30 },    // Ramp up
        { duration: '3m', target: 60 },    // Steady state
        { duration: '1m', target: 120 },   // Spike
        { duration: '3m', target: 60 },    // Return to steady
        { duration: '1m', target: 0 },     // Ramp down
      ],
      exec: 'browseScenario',
      tags: { scenario: 'browse' },
    },

    // 25% of traffic: power users (read + write)
    power_user: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 15 },
        { duration: '3m', target: 25 },
        { duration: '1m', target: 50 },
        { duration: '3m', target: 25 },
        { duration: '1m', target: 0 },
      ],
      exec: 'powerUserScenario',
      tags: { scenario: 'power_user' },
    },

    // 15% of traffic: analytics spike (expensive queries)
    analytics_spike: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 10 },
        { duration: '3m', target: 15 },
        { duration: '1m', target: 30 },
        { duration: '3m', target: 15 },
        { duration: '1m', target: 0 },
      ],
      exec: 'analyticsSpikeScenario',
      tags: { scenario: 'analytics_spike' },
    },
  },

  thresholds: {
    // Global SLOs
    http_req_duration: ['p(95)<500', 'p(99)<2000'],
    http_req_failed: ['rate<0.05'],
    errors: ['rate<0.10'],

    // Per-operation SLOs
    login_duration: ['p(95)<1000'],
    transaction_list_duration: ['p(95)<500'],
    transaction_create_duration: ['p(95)<500'],
    analytics_duration: ['p(95)<1000'],
    deep_pagination_duration: ['p(95)<500'],
    filter_query_duration: ['p(95)<500'],
  },
};

// ---------------------------------------------------------------------------
// Auth Helper -- login and get cookie jar for each VU iteration
// ---------------------------------------------------------------------------
function authenticatedSession() {
  const user = users[__VU % TOTAL_USERS];
  const jar = http.cookieJar();

  // Login -- sets auth_token cookie
  const start = Date.now();
  const loginRes = http.post(
    `${BASE_URL}${API_PREFIX}/auth/login`,
    JSON.stringify({ email: user.email, password: user.password }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { name: 'login' },
      redirects: 0,
    },
  );
  loginDuration.add(Date.now() - start);
  totalRequests.add(1);

  const loginOk = loginRes.status === 200 || loginRes.status === 201;
  check(loginRes, { 'login OK': () => loginOk });
  errorRate.add(!loginOk);

  if (!loginOk) {
    return null;
  }

  // Extract auth cookie -- the Legacy API sets it as httpOnly cookie
  // k6 automatically stores cookies from Set-Cookie headers in the jar
  return {
    headers: { 'Content-Type': 'application/json' },
  };
}

// ---------------------------------------------------------------------------
// Scenario 1: Browse (Read-Heavy)
// ---------------------------------------------------------------------------
export function browseScenario() {
  const params = authenticatedSession();
  if (!params) return;

  // List transactions (page 1, default limit=20)
  group('Browse - List Transactions', () => {
    const start = Date.now();
    const res = http.get(`${BASE_URL}${API_PREFIX}/transactions?limit=20`, {
      ...params,
      tags: { name: 'tx_list' },
    });
    txListDuration.add(Date.now() - start);
    totalRequests.add(1);
    check(res, { 'tx list OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.3);

  // List categories
  group('Browse - List Categories', () => {
    const res = http.get(`${BASE_URL}${API_PREFIX}/categories`, {
      ...params,
      tags: { name: 'categories' },
    });
    totalRequests.add(1);
    check(res, { 'categories OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.3);

  // Health check
  group('Browse - Health', () => {
    const res = http.get(`${BASE_URL}/health`, { tags: { name: 'health' } });
    totalRequests.add(1);
    check(res, { 'health OK': (r) => r.status === 200 });
  });

  sleep(0.5);
}

// ---------------------------------------------------------------------------
// Scenario 2: Power User (Read + Write + Filter + Pagination)
// ---------------------------------------------------------------------------
export function powerUserScenario() {
  const params = authenticatedSession();
  if (!params) return;

  // First get categories to get a valid categoryId
  let categoryId = null;
  group('Power - Get Categories', () => {
    const catRes = http.get(`${BASE_URL}${API_PREFIX}/categories?type=expense`, {
      ...params,
      tags: { name: 'categories_for_create' },
    });
    totalRequests.add(1);
    if (catRes.status === 200) {
      try {
        const body = JSON.parse(catRes.body);
        const cats = body.data || body;
        if (Array.isArray(cats) && cats.length > 0) {
          categoryId = cats[Math.floor(Math.random() * cats.length)].id;
        }
      } catch (_) {
        // ignore parse errors
      }
    }
  });

  sleep(0.1);

  // Create a transaction (only if we have a categoryId)
  if (categoryId) {
    group('Power - Create Transaction', () => {
      const start = Date.now();
      const res = http.post(
        `${BASE_URL}${API_PREFIX}/transactions`,
        JSON.stringify({
          type: Math.random() < 0.8 ? 'expense' : 'income',
          amount: Math.floor(Math.random() * 5000) + 100,
          categoryId: categoryId,
          occurredAt: new Date().toISOString(),
          merchant: 'StressTest Merchant',
          notes: `k6 stress test ${Date.now()}`,
          paymentMethod: 'UPI',
        }),
        { ...params, tags: { name: 'tx_create' } },
      );
      txCreateDuration.add(Date.now() - start);
      totalRequests.add(1);
      check(res, { 'tx created': (r) => r.status === 200 || r.status === 201 });
      errorRate.add(res.status !== 200 && res.status !== 201);
    });
  }

  sleep(0.2);

  // Filter by date range (last 30 days)
  group('Power - Filter by Date', () => {
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 30 * 86400000).toISOString();
    const start = Date.now();
    const res = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=50`,
      { ...params, tags: { name: 'tx_filter_date' } },
    );
    filterDuration.add(Date.now() - start);
    totalRequests.add(1);
    check(res, { 'filter date OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.2);

  // Filter by type
  group('Power - Filter by Type', () => {
    const start = Date.now();
    const res = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?type=expense&limit=50`,
      { ...params, tags: { name: 'tx_filter_type' } },
    );
    filterDuration.add(Date.now() - start);
    totalRequests.add(1);
    check(res, { 'filter type OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.2);

  // Deep pagination -- page 1, then page 2
  group('Power - Deep Pagination', () => {
    const start = Date.now();

    // Page 1
    const page1 = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?page=1&limit=20`,
      { ...params, tags: { name: 'tx_page1' } },
    );
    totalRequests.add(1);

    // Page 2
    const page2 = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?page=2&limit=20`,
      { ...params, tags: { name: 'tx_page2' } },
    );
    totalRequests.add(1);

    // Page 5 (deeper)
    const page5 = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?page=5&limit=20`,
      { ...params, tags: { name: 'tx_page5' } },
    );
    totalRequests.add(1);

    paginationDuration.add(Date.now() - start);
    check(page1, { 'page1 OK': (r) => r.status === 200 });
    check(page2, { 'page2 OK': (r) => r.status === 200 });
    check(page5, { 'page5 OK': (r) => r.status === 200 });
    errorRate.add(page1.status !== 200);
    errorRate.add(page5.status !== 200);
  });

  sleep(0.5);
}

// ---------------------------------------------------------------------------
// Scenario 3: Analytics Spike (Expensive Queries)
// ---------------------------------------------------------------------------
export function analyticsSpikeScenario() {
  const params = authenticatedSession();
  if (!params) return;

  // Large transaction list (100 items) -- expensive for 10K+ per user
  group('Analytics - Large Page', () => {
    const start = Date.now();
    const res = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?limit=100`,
      { ...params, tags: { name: 'tx_large_page' } },
    );
    analyticsDuration.add(Date.now() - start);
    totalRequests.add(1);
    check(res, { 'large page OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.5);

  // Search by merchant
  group('Analytics - Search', () => {
    const start = Date.now();
    const res = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?q=Swiggy&limit=50`,
      { ...params, tags: { name: 'tx_search' } },
    );
    analyticsDuration.add(Date.now() - start);
    totalRequests.add(1);
    check(res, { 'search OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.5);

  // Filtered by amount range
  group('Analytics - Amount Range', () => {
    const start = Date.now();
    const res = http.get(
      `${BASE_URL}${API_PREFIX}/transactions?minAmount=1000&maxAmount=5000&limit=50`,
      { ...params, tags: { name: 'tx_amount_range' } },
    );
    analyticsDuration.add(Date.now() - start);
    totalRequests.add(1);
    check(res, { 'amount range OK': (r) => r.status === 200 });
    errorRate.add(res.status !== 200);
  });

  sleep(0.5);

  // Multiple category fetch + filtered transactions
  group('Analytics - Category Breakdown', () => {
    const start = Date.now();
    const catRes = http.get(
      `${BASE_URL}${API_PREFIX}/categories`,
      { ...params, tags: { name: 'categories_analytics' } },
    );
    totalRequests.add(1);

    if (catRes.status === 200) {
      try {
        const body = JSON.parse(catRes.body);
        const cats = body.data || body;
        if (Array.isArray(cats) && cats.length > 0) {
          // Fetch transactions for a random category
          const cat = cats[Math.floor(Math.random() * cats.length)];
          const catTxRes = http.get(
            `${BASE_URL}${API_PREFIX}/transactions?categoryId=${cat.id}&limit=50`,
            { ...params, tags: { name: 'tx_by_category' } },
          );
          totalRequests.add(1);
          check(catTxRes, { 'category tx OK': (r) => r.status === 200 });
        }
      } catch (_) {
        // ignore
      }
    }

    analyticsDuration.add(Date.now() - start);
    check(catRes, { 'categories OK': (r) => r.status === 200 });
    errorRate.add(catRes.status !== 200);
  });

  sleep(1);
}

// ---------------------------------------------------------------------------
// Teardown
// ---------------------------------------------------------------------------
export function teardown() {
  console.log('');
  console.log('='.repeat(60));
  console.log('  STRESS TEST COMPLETE');
  console.log('  Check Grafana at http://localhost:3001 for detailed metrics');
  console.log('='.repeat(60));
}
