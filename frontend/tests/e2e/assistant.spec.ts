import { test, expect } from '@playwright/test';

test.describe('AI Assistant', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('Demo@123456');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
    await page.goto('/assistant');
  });

  test('should display assistant page', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'New Chat' })).toBeVisible();
  });

  test('should show suggestions when no conversation is active', async ({ page }) => {
    await expect(page.getByText('Start a new conversation')).toBeVisible();
    await expect(page.getByRole('button', { name: /spend/i })).toBeVisible();
  });

  test('should create new conversation and send message', async ({ page }) => {
    await page.getByRole('button', { name: 'New Chat' }).click();
    
    // Wait for conversation to be created
    await page.waitForTimeout(1000);
    
    // Type a message
    const input = page.getByPlaceholder('Ask about your finances...');
    await input.fill('How much did I spend this month?');
    await page.getByRole('button', { name: /send/i }).click();
    
    // Wait for response
    await page.waitForTimeout(3000);
    
    // Should see the user message
    await expect(page.getByText('How much did I spend this month?')).toBeVisible();
  });

  test('should display conversation history', async ({ page }) => {
    // Create a conversation first
    await page.getByRole('button', { name: 'New Chat' }).click();
    await page.waitForTimeout(1000);
    
    // Send a message
    const input = page.getByPlaceholder('Ask about your finances...');
    await input.fill('Show my spending');
    await page.getByRole('button', { name: /send/i }).click();
    
    // Wait for response
    await page.waitForTimeout(3000);
    
    // Conversation should appear in sidebar
    const sidebar = page.locator('aside');
    await expect(sidebar.getByText(/Show my spending|New conversation/i)).toBeVisible();
  });
});

test.describe('Search Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('Demo@123456');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
    await page.goto('/search');
  });

  test('should display search page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Search Transactions' })).toBeVisible();
    await expect(page.getByPlaceholder('Search transactions...')).toBeVisible();
  });

  test('should show search mode buttons', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Keyword' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Semantic' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hybrid' })).toBeVisible();
  });

  test('should perform search', async ({ page }) => {
    await page.getByPlaceholder('Search transactions...').fill('food');
    await page.getByRole('button', { name: 'Search' }).click();
    
    // Wait for results
    await page.waitForTimeout(2000);
    
    // Should show results section
    await expect(page.getByText(/Results for "food"/)).toBeVisible();
  });
});
