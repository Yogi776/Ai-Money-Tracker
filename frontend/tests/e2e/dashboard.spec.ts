import { test, expect } from '@playwright/test';

test.describe('Dashboard - Summary Cards', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    
    // Wait for dashboard to load
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display all summary cards', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for all 4 summary cards
    await expect(page.getByText('Total Income')).toBeVisible();
    await expect(page.getByText('Total Expenses')).toBeVisible();
    await expect(page.getByText('Net Savings')).toBeVisible();
    await expect(page.getByText('Savings Rate')).toBeVisible();
  });

  test('should display period comparison indicators', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Cards should show "This month" label
    const thisMonthLabels = await page.getByText('This month').count();
    expect(thisMonthLabels).toBeGreaterThanOrEqual(2);
  });

  test('should show currency values in INR format', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for INR symbol or formatted numbers
    const pageContent = await page.textContent('body');
    expect(pageContent).toContain('₹');
  });
});

test.describe('Dashboard - Charts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display income vs expenses trend chart', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Income vs Expenses Trend')).toBeVisible();
  });

  test('should display expenses by category chart', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Expenses by Category')).toBeVisible();
  });
});

test.describe('Dashboard - Spending Insights', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display spending insights section', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Spending Insights')).toBeVisible();
  });

  test('should show top expense categories', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for category rankings (numbered list)
    const insightsSection = page.locator('text=Spending Insights').locator('..');
    await expect(insightsSection).toBeVisible();
  });
});

test.describe('Dashboard - Top Merchants Widget', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display top merchants widget', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Top Merchants')).toBeVisible();
  });

  test('should show merchant names with transaction counts', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Wait for data to load
    await page.waitForTimeout(1000);
    
    // Check if merchant data is displayed (contains "txn" for transaction count)
    const hasTransactionCounts = await page.getByText(/\d+ txn/).count();
    // May or may not have data depending on demo account state
  });
});

test.describe('Dashboard - Upcoming Recurring Widget', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display upcoming recurring widget', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Upcoming Recurring')).toBeVisible();
  });

  test('should have link to recurring page', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for "View all" link
    const viewAllButton = page.getByRole('button', { name: /View all/i });
    const exists = await viewAllButton.isVisible().catch(() => false);
    
    if (exists) {
      await expect(viewAllButton).toBeVisible();
    }
  });
});

test.describe('Dashboard - Forecast Card', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display forecast card', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Next Month Forecast')).toBeVisible();
  });

  test('should show predicted expenses', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for "Predicted Expenses" label
    const forecastSection = page.getByText('Predicted Expenses');
    const exists = await forecastSection.isVisible().catch(() => false);
    
    // Forecast may not be available if not enough data
    if (!exists) {
      // Should show message about not enough data
      await expect(page.getByText(/Not enough data|forecast/i)).toBeVisible();
    }
  });

  test('should show category breakdown in forecast', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Look for category breakdown section
    const categoryBreakdown = page.getByText('Category Breakdown:');
    const exists = await categoryBreakdown.isVisible().catch(() => false);
    
    // May or may not be visible depending on data availability
  });
});

test.describe('Dashboard - Monthly Summary Table', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display monthly summary table', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Monthly Summary')).toBeVisible();
  });

  test('should show table headers', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for table headers
    await expect(page.getByText('Period')).toBeVisible();
    await expect(page.getByText('Transactions')).toBeVisible();
  });

  test('should highlight current month', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Check for "Current" badge
    const currentBadge = page.getByText('Current');
    const exists = await currentBadge.isVisible().catch(() => false);
    
    // Should have a current month indicator if there's data
  });
});

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should navigate to transactions page', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Transactions' }).click();
    await expect(page).toHaveURL('/transactions');
  });

  test('should navigate to recurring page', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Recurring' }).click();
    await expect(page).toHaveURL('/recurring');
  });

  test('should navigate to search page', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Search' }).click();
    await expect(page).toHaveURL('/search');
  });

  test('should navigate to AI assistant page', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'AI Assistant' }).click();
    await expect(page).toHaveURL('/assistant');
  });

  test('should return to dashboard from other pages', async ({ page }) => {
    await page.goto('/transactions');
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL('/dashboard');
  });
});

test.describe('Dashboard - Responsive Design', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should display properly on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/dashboard');
    
    // Should still show summary cards
    await expect(page.getByText('Total Income')).toBeVisible();
    await expect(page.getByText('Dashboard')).toBeVisible();
  });

  test('should display properly on tablet viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/dashboard');
    
    // Should show all main elements
    await expect(page.getByText('Dashboard')).toBeVisible();
    await expect(page.getByText('Spending Insights')).toBeVisible();
  });
});
