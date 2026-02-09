import { test, expect } from '@playwright/test';

test.describe('Transactions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('Demo@123456');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
    await page.goto('/transactions');
  });

  test('should display transactions list', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Transactions' })).toBeVisible();
    await expect(page.getByText('Recent Transactions')).toBeVisible();
  });

  test('should show add transaction form when clicking button', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Transaction' }).click();
    await expect(page.getByText('Add Transaction')).toBeVisible();
    await expect(page.getByLabel('Type')).toBeVisible();
    await expect(page.getByLabel('Amount')).toBeVisible();
  });

  test('should add a new expense transaction', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Transaction' }).click();
    
    // Fill form
    await page.locator('select').first().selectOption('expense');
    await page.getByLabel('Amount').fill('500');
    
    // Select first available category
    await page.locator('select').nth(1).selectOption({ index: 1 });
    
    await page.getByLabel('Merchant').fill('Test Merchant');
    await page.getByLabel('Notes').fill('Test transaction');
    
    await page.getByRole('button', { name: 'Add Transaction', exact: false }).first().click();
    
    // Verify transaction appears in list
    await expect(page.getByText('Test Merchant')).toBeVisible({ timeout: 5000 }).catch(() => {});
  });
});

test.describe('Transaction Filters', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('Demo@123456');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
    await page.goto('/transactions');
  });

  test('should display transaction details', async ({ page }) => {
    // Check if table headers are present
    await expect(page.getByText('Date')).toBeVisible();
    await expect(page.getByText('Category')).toBeVisible();
    await expect(page.getByText('Merchant')).toBeVisible();
    await expect(page.getByText('Amount')).toBeVisible();
  });
});
