import { expect, test } from '@playwright/test';

test('sign up, save profile, and activate catalog recommendations', async ({ page }) => {
  const email = 'test-' + crypto.randomUUID() + '@example.com';

  await page.goto('/login');
  await page.getByRole('button', { name: "Don't have an account? Create one" }).click();
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password').fill('password123');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/\/today$/);

  await page.getByRole('link', { name: 'Complete your profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.getByLabel('Curl pattern').selectOption('3B');
  await page.getByLabel('Primary focus').selectOption('length_retention');
  await page.getByLabel('Avoid products that list fragrance or parfum').check();
  await page.getByLabel('Goal notes').fill('Less breakage while detangling');
  await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/profile') && res.request().method() === 'POST',
    ),
    page.getByRole('button', { name: 'Save profile' }).click(),
  ]);

  await page.reload();
  await expect(page.getByLabel('Primary focus')).toHaveValue('length_retention');
  await expect(page.getByLabel('Goal notes')).toHaveValue('Less breakage while detangling');

  await page.getByRole('link', { name: 'Products' }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByText('Test everyday shampoo')).toBeVisible();
  await expect(page.getByText('Hidden staged shampoo')).toHaveCount(0);

  await page.getByRole('link', { name: 'Recs' }).click();
  await expect(page).toHaveURL(/\/recommendations$/);
  await page.getByRole('button', { name: 'Build my routine' }).click();
  await expect(page.getByText('Catalog rules ranked these picks.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Test everyday shampoo/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Test slip conditioner/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Test curl styler/ })).toBeVisible();
  await expect(page.getByText(/slip for easier detangling/)).toBeVisible();
  await expect(page.getByText(/No eligible picks.*leave-in/i)).toBeVisible();
  await expect(page.getByText('Hidden staged shampoo')).toHaveCount(0);
  await expect(page.getByText('Test fragranced leave-in')).toHaveCount(0);

  await page.getByRole('button', { name: 'Activate routine' }).click();
  await expect(page).toHaveURL(/\/routines$/);
  await expect(page.getByText('Personalized wash routine')).toBeVisible();
  await expect(page.getByText('Test everyday shampoo')).toBeVisible();
  await expect(page.getByText('Test slip conditioner')).toBeVisible();
  await expect(page.getByText('Test curl styler')).toBeVisible();
  await expect(page.getByText(/slip for easier detangling/)).toBeVisible();

  await page.reload();
  await expect(page.getByText('Test slip conditioner')).toBeVisible();
  await expect(page.getByText(/slip for easier detangling/)).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText('Personalized wash routine')).toBeVisible();
});
