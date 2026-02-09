/**
 * Generate a mock JWT for testing (does not hit the auth service).
 * For integration tests that need a valid-looking token.
 */
export function createTestToken(userId: string): string {
  // In tests, the auth guard should be mocked.
  // This is just a placeholder token with the user ID embedded.
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, email: 'test@test.com', iat: Math.floor(Date.now() / 1000) }),
  ).toString('base64url');
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  return `${header}.${payload}.test-signature`;
}
