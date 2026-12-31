import { expect, test } from '@playwright/test';

test('guides a new profile and retains distinct texture choices after reload', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Get started' }).click();
  await page
    .getByLabel('Email', { exact: true })
    .fill(`profile-${crypto.randomUUID()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('password123');
  await page.getByLabel('Confirm password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole('button', { name: 'Start the journey' }).click();
  await page.getByRole('button', { name: 'Start hair profile' }).click();

  const name = page.getByRole('textbox', { name: 'What’s your name?' });
  await name.fill('maricón');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('#answer-error')).toHaveText(
    'Please enter a name without offensive language.',
  );
  await name.fill('Reese');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: /birthday/ })).toBeVisible();
  await page.getByRole('link', { name: 'Finish later' }).click();
  await expect(page).toHaveURL(/\/today\?later=1$/);
  await expect(page.getByText('Hey, Reese.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Continue your profile' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  for (const title of [/birthday/, /identify/]) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.getByRole('button', { name: 'Skip for now' }).click();
  }
  await page.getByRole('button', { name: 'Indoor exercise' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: /felt lately/ })).toBeVisible();
  await page.getByRole('button', { name: 'Not sure', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: /roots live/ })).toBeVisible();
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('button', { name: 'Humid', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: /tap water/ })).toBeVisible();
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page.getByRole('heading', {name:/do you wash with/})).toBeVisible();
  await page.getByRole('button',{name:'Skip for now'}).click();
  await expect(page.getByText('Your world complete')).toBeVisible();
  await page.getByRole('button', { name: 'Continue to your nature' }).click();

  await page.getByRole('button', { name: 'Not sure', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'A little guidance' })).toContainText(
    'a small section dry',
  );
  await page.getByRole('dialog', { name: 'A little guidance' }).getByRole('button', { name: 'Close' }).click();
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
  await page.getByRole('link', { name: 'Finish later' }).click();
  await expect(page).toHaveURL(/\/today\?later=1$/);
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await page.getByRole('link', { name: 'Edit Name', exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding\?edit=name$/);
  await page.getByRole('textbox', { name: 'What’s your name?' }).fill('Renée');
  await page.getByRole('button', { name: 'Save answer' }).click();
  await expect(page).toHaveURL(/\/profile\?saved=answer#answer-name$/);
  await expect(page.getByText('Renée', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Your growth signature' })).toBeVisible();
  await page.getByRole('link', { name: 'Edit Ingredients to avoid', exact: true }).click();
  await page.getByRole('button', { name: 'Dyes / colorants', exact: true }).click();
  await page.getByRole('button', { name: 'Save answer' }).click();
  await page.getByRole('dialog', { name: 'Update your hair profile?' }).getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading',{name:/ingredient choices/})).toBeVisible();
  await page.getByRole('button',{name:'Personal preference'}).click();
  await page.getByRole('button',{name:'Save answer'}).click();
  await expect(page).toHaveURL(/\/profile\?saved=answer#answer-allergies$/);
  await expect(page.getByText('Dyes / colorants', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Edit Ingredients to avoid', exact: true }).click();
  await page.getByRole('button', { name: 'None that I know of', exact: true }).click();
  await page.getByRole('button', { name: 'Save answer' }).click();
  await page.getByRole('dialog', { name: 'Update your hair profile?' }).getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('None that I know of', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('None that I know of', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Profile photo', exact: true })).toBeVisible();
  await page.locator('input[aria-label="Choose profile photo"]').setInputFiles({
    name: 'avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRysAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  const crop = page.getByRole('dialog', { name: 'Crop your photo' });
  await expect(crop).toBeVisible();
  await crop.getByRole('slider', { name: 'Zoom' }).fill('2');
  await crop.getByRole('button', { name: 'Save photo' }).click();
  await expect(page.getByText('Profile photo saved.', { exact: true })).toBeVisible();
});
