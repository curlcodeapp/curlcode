import { expect, test } from '@playwright/test';

test('guides a new profile and retains distinct texture choices after reload', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Get started' }).click();
  await page
    .getByLabel('Email', { exact: true })
    .fill(`profile-${crypto.randomUUID()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole('button', { name: 'Start hair profile' }).click();

  await page.getByRole('textbox').fill('Reese');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  for (const title of [/birthday/, /identify/, /live/]) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.getByRole('button', { name: 'Skip for now' }).click();
  }
  await page.getByRole('button', { name: 'Humid', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Indoor exercise' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: /felt lately/ })).toBeVisible();
  await page.getByRole('button', { name: 'Skip for now' }).click();

  await page.getByRole('button', { name: 'Not sure' }).click();
  await expect(page.getByRole('complementary', { name: 'How to check' })).toContainText(
    'a small section dry',
  );
  await page.getByRole('button', { name: 'Coily', exact: true }).click();
  await page.getByRole('button', { name: /^4A/ }).click();
  await page.getByRole('button', { name: /^4C/ }).click();
  await expect(page.getByText('2 selected')).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: /one strand/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /one strand/ })).toBeVisible();
  await page.getByRole('button', { name: 'Previous question' }).click();
  await page.getByRole('button', { name: 'Coily', exact: true }).click();
  await expect(page.getByRole('button', { name: /^4A/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /^4C/ })).toHaveAttribute('aria-pressed', 'true');
});
