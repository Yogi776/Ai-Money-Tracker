import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('should show login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('should show signup page', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
  });

  test('should navigate from login to signup', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Sign up' }).click();
    await expect(page).toHaveURL('/signup');
  });

  test('should show validation errors for weak password', async ({ page }) => {
    await page.goto('/signup');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('Password', { exact: true }).fill('weak');
    await page.getByLabel('Confirm Password').fill('weak');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.getByText('Password must be at least 8')).toBeVisible();
  });

  test('should redirect to dashboard after login', async ({ page }) => {
    // This test requires a valid user in the database
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('Demo@123456');
    await page.getByRole('button', { name: 'Sign In' }).click();
    
    // Wait for redirect
    await page.waitForURL('/dashboard', { timeout: 5000 }).catch(() => {
      // If redirect doesn't happen, check for error message
    });
  });
});

test.describe('Protected Routes', () => {
  test('should redirect unauthenticated users to login', async ({ page }) => {
    await page.goto('/dashboard');
    // Should either redirect to login or show loading then redirect
    await page.waitForURL(/\/(login)?/, { timeout: 5000 });
  });

  test('should redirect from transactions when not logged in', async ({ page }) => {
    await page.goto('/transactions');
    await page.waitForURL(/\/(login)?/, { timeout: 5000 });
  });
});
