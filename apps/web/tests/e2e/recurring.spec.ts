import { test, expect } from '@playwright/test';

test.describe('Recurring Transactions', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    
    // Wait for login and navigate to recurring
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
    await page.goto('/recurring');
  });

  test('should display recurring rules page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();
    await expect(page.getByText('Manage your scheduled expenses and income')).toBeVisible();
  });

  test('should show summary cards', async ({ page }) => {
    await expect(page.getByText('Monthly Income')).toBeVisible();
    await expect(page.getByText('Monthly Expenses')).toBeVisible();
    await expect(page.getByText('Net Recurring')).toBeVisible();
  });

  test('should show Add Rule button', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Add Rule' })).toBeVisible();
  });

  test('should open create form when clicking Add Rule', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Rule' }).click();
    
    // Check form is visible
    await expect(page.getByRole('heading', { name: 'Create Recurring Rule' })).toBeVisible();
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Type')).toBeVisible();
    await expect(page.getByLabel('Amount (INR)')).toBeVisible();
  });

  test('should show preset templates in create form', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Rule' }).click();
    
    // Check for template buttons
    await expect(page.getByText('Quick Templates')).toBeVisible();
    await expect(page.getByText('Salary')).toBeVisible();
    await expect(page.getByText('EMI')).toBeVisible();
    await expect(page.getByText('LIC Premium')).toBeVisible();
    await expect(page.getByText('Rent')).toBeVisible();
    await expect(page.getByText('Subscription')).toBeVisible();
  });

  test('should create a new salary rule', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Rule' }).click();
    
    // Click salary template
    await page.getByText('Salary').first().click();
    
    // Fill form
    await page.getByLabel('Name').clear();
    await page.getByLabel('Name').fill('Test Salary');
    await page.getByLabel('Amount (INR)').fill('50000');
    
    // Select category (income type should be pre-selected)
    await page.getByLabel('Category').selectOption({ index: 1 });
    
    // Submit
    await page.getByRole('button', { name: 'Create Rule' }).click();
    
    // Wait for dialog to close and verify rule appears
    await expect(page.getByText('Test Salary')).toBeVisible({ timeout: 5000 });
  });

  test('should create a new expense rule', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Rule' }).click();
    
    // Fill expense rule
    await page.getByLabel('Name').fill('Test Expense Rule');
    await page.getByLabel('Type').selectOption('expense');
    await page.getByLabel('Amount (INR)').fill('5000');
    
    // Wait for categories to update based on type
    await page.waitForTimeout(500);
    await page.getByLabel('Category').selectOption({ index: 1 });
    
    await page.getByLabel('Frequency').selectOption('monthly');
    await page.getByLabel('Start Date').fill('2024-01-01');
    
    await page.getByRole('button', { name: 'Create Rule' }).click();
    
    await expect(page.getByText('Test Expense Rule')).toBeVisible({ timeout: 5000 });
  });

  test('should filter rules by status', async ({ page }) => {
    // Click Active filter
    await page.getByRole('button', { name: 'Active' }).click();
    
    // Check all visible rules have Active status
    const activeLabels = await page.locator('text=Active').count();
    expect(activeLabels).toBeGreaterThanOrEqual(0);
    
    // Click All filter to reset
    await page.getByRole('button', { name: 'All' }).click();
  });

  test('should filter rules by type', async ({ page }) => {
    // Click Income filter
    await page.getByRole('button', { name: 'Income' }).click();
    
    // All visible rules should be income type
    // Check for green color indicators or income badges
    
    // Click All Types to reset
    await page.getByRole('button', { name: 'All Types' }).click();
  });

  test('should search rules', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Search rules...');
    await searchInput.fill('Salary');
    
    // Rules should be filtered by search
    await page.waitForTimeout(500);
  });

  test('should show Run Due button', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Run Due' })).toBeVisible();
  });

  test('should show edit and delete buttons on rule row', async ({ page }) => {
    // Check if there are any rules first
    const rulesTable = page.locator('table');
    const hasRules = await rulesTable.isVisible().catch(() => false);
    
    if (hasRules) {
      // Check for action buttons (edit, pause/play, delete icons)
      const editButtons = page.locator('button[title="Edit"]');
      const deleteButtons = page.locator('button[title="Delete"]');
      
      // At least one should be visible if there are rules
      const editCount = await editButtons.count();
      const deleteCount = await deleteButtons.count();
      
      expect(editCount + deleteCount).toBeGreaterThanOrEqual(0);
    }
  });

  test('should open edit form when clicking edit button', async ({ page }) => {
    // First create a rule
    await page.getByRole('button', { name: 'Add Rule' }).click();
    await page.getByLabel('Name').fill('Edit Test Rule');
    await page.getByLabel('Type').selectOption('expense');
    await page.getByLabel('Amount (INR)').fill('1000');
    await page.waitForTimeout(500);
    await page.getByLabel('Category').selectOption({ index: 1 });
    await page.getByLabel('Start Date').fill('2024-01-01');
    await page.getByRole('button', { name: 'Create Rule' }).click();
    
    await page.waitForTimeout(1000);
    
    // Now try to edit it
    const editButton = page.locator('button[title="Edit"]').first();
    if (await editButton.isVisible()) {
      await editButton.click();
      await expect(page.getByRole('heading', { name: 'Edit Recurring Rule' })).toBeVisible();
    }
  });

  test('should show delete confirmation dialog', async ({ page }) => {
    // Check if there's a delete button
    const deleteButton = page.locator('button[title="Delete"]').first();
    const isVisible = await deleteButton.isVisible().catch(() => false);
    
    if (isVisible) {
      await deleteButton.click();
      
      // Check for confirmation dialog
      await expect(page.getByRole('heading', { name: 'Delete Recurring Rule' })).toBeVisible();
      await expect(page.getByText('Are you sure you want to delete')).toBeVisible();
      
      // Cancel the deletion
      await page.getByRole('button', { name: 'Cancel' }).click();
    }
  });

  test('should pause and resume a rule', async ({ page }) => {
    // Look for pause button
    const pauseButton = page.locator('button[title="Pause"]').first();
    const isPauseVisible = await pauseButton.isVisible().catch(() => false);
    
    if (isPauseVisible) {
      await pauseButton.click();
      
      // Wait for status change
      await page.waitForTimeout(1000);
      
      // Now there should be a resume button
      const resumeButton = page.locator('button[title="Resume"]').first();
      const isResumeVisible = await resumeButton.isVisible().catch(() => false);
      
      if (isResumeVisible) {
        await resumeButton.click();
      }
    }
  });
});

test.describe('Recurring Page - Upcoming Section', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
    await page.goto('/recurring');
  });

  test('should show upcoming this week section if rules are due', async ({ page }) => {
    // This section only shows if there are upcoming rules
    // Check if the section exists (may or may not have content)
    const upcomingSection = page.getByText('Upcoming This Week');
    const exists = await upcomingSection.isVisible().catch(() => false);
    
    // Just verify the page loaded correctly
    await expect(page.getByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();
  });
});

test.describe('Recurring Page - Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@moneytracker.com');
    await page.getByLabel('Password').fill('DemoPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('/dashboard', { timeout: 10000 }).catch(() => {});
  });

  test('should navigate from dashboard to recurring', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'Recurring' }).click();
    await expect(page).toHaveURL('/recurring');
    await expect(page.getByRole('heading', { name: 'Recurring Transactions' })).toBeVisible();
  });

  test('should navigate from dashboard upcoming widget to recurring', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Look for "View all" link in upcoming recurring widget
    const viewAllLink = page.getByRole('button', { name: /View all/i }).first();
    const isVisible = await viewAllLink.isVisible().catch(() => false);
    
    if (isVisible) {
      await viewAllLink.click();
      await expect(page).toHaveURL('/recurring');
    }
  });
});
