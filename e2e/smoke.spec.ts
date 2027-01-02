import { expect, test } from '@playwright/test';

test('sign up, save profile, and activate catalog recommendations', async ({ page }) => {
  test.setTimeout(90000);
  const requireAi = process.env.CURLCODE_REQUIRE_AI_RANKING === '1';
  const email = 'test-' + crypto.randomUUID() + '@example.com';

  await page.goto('/login');
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password', { exact: true }).fill('password123');
  await page.getByLabel('Confirm password', { exact: true }).fill('not-matching123');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByRole('alert')).toHaveText('Passwords do not match.');
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password', { exact: true }).fill('password123');
  await page.getByLabel('Confirm password', { exact: true }).fill('password123');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole('button', { name: 'Start the journey' }).click();
  await page.getByRole('button', { name: 'Start hair profile' }).click();
  await page.getByRole('link', { name: 'Finish later' }).click();
  await expect(page).toHaveURL(/\/today\?later=1$/);
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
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
  await page.getByText('Add a product you own', { exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Search the catalog' });
  await search.fill('Test everyday');
  await expect(page.getByRole('button', { name: /Test everyday shampoo/ })).toBeVisible();
  await search.fill('Hidden staged');
  await expect(page.getByText('No match. Enter the product below to add it.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Hidden staged shampoo/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Routines', exact: true }).click();
  await expect(page).toHaveURL(/\/routines$/);
  await page.getByRole('link', { name: 'Build a routine' }).click();
  await expect(page).toHaveURL(/\/recommendations$/);
  const style=page.getByRole('combobox',{name:'How are you wearing your hair?'});
  await style.selectOption('two_strand_twists');
  await expect(style).toHaveValue('two_strand_twists');
  await style.selectOption('wash_and_go');
  await page.getByRole('button', { name: 'Generate my complete routine' }).click();
  await expect(style).toHaveValue('wash_and_go');
  await expect(page.getByRole('heading', { name: /Your wash & go routine/i })).toBeVisible();
  await page.getByRole('button', { name: 'Discover my steps' }).click();
  for(let i=0;i<8;i++){const finish=page.getByRole('button',{name:'Go to my routine'});if(await finish.isVisible()){await finish.click();break;}await page.getByRole('button',{name:'Next step'}).click();}
  await expect(page.locator('[data-ranking]')).toHaveAttribute(
    'data-ranking',
    requireAi ? 'ai' : 'catalog',
  );
  const picks = page.getByRole('heading', {
    name: /^Color Wow Test (?:everyday shampoo|alternate shampoo|slip conditioner|curl styler)$/,
  });
  await expect(picks).toHaveCount(3);
  const picksToSave = await picks.evaluateAll((links) =>
    links.map((link) => ({
      name: link.textContent?.trim().replace(/^Color Wow /, '') ?? '',
      note: link.nextElementSibling?.textContent?.trim() ?? '',
    })),
  );
  expect(picksToSave.map(({ name }) => name)).toEqual([
    requireAi
      ? expect.stringMatching(/^Test (?:everyday|alternate) shampoo$/)
      : 'Test everyday shampoo',
    'Test slip conditioner',
    'Test curl styler',
  ]);
  if (!requireAi) {
    await expect(page.getByText(/slip for easier detangling/)).toBeVisible();
  }
  await expect(page.getByText(/No eligible picks.*leave-in/i)).toBeVisible();
  await expect(page.getByText('Hidden staged shampoo')).toHaveCount(0);
  await expect(page.getByText('Test fragranced leave-in')).toHaveCount(0);

  await page.getByLabel('Routine nickname').fill('Review Wash Routine');
  await page.getByRole('button', { name: 'Save routine' }).click();
  await expect(page).toHaveURL(/\/routines\?saved=1&selected=/);
  await expect(page.getByRole('heading', { name: 'Review Wash Routine' })).toBeVisible();
  for (const { name, note } of picksToSave) {
    expect(note).toBeTruthy();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText(note, { exact: true })).toBeVisible();
  }

  await page.reload();
  for (const { name, note } of picksToSave) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText(note, { exact: true })).toBeVisible();
  }

  await page.getByRole('link', { name: 'Edit routine', exact: true }).click();
  const cleanse = page.getByRole('heading', { name: /Cleanse/i }).locator('..');
  await cleanse.getByRole('button', { name: 'Get a recommendation' }).click();
  await expect(cleanse.getByRole('button', { name: 'Use this instead' })).toBeVisible();
  if (!requireAi) {
    await cleanse.getByRole('button', { name: 'Try another', exact: true }).click();
    await expect(
      cleanse.getByText('Color Wow Test alternate shampoo', { exact: true }),
    ).toBeVisible();
    await cleanse.getByRole('button', { name: 'Use this instead' }).click();
    await expect(cleanse.getByText('Routine updated.', { exact: true })).toBeVisible();
  }

  await page.goto('/profile');
  await page.getByLabel('Curl pattern').selectOption('1A');
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/profile') && res.request().method() === 'POST'),
    page.getByRole('button', { name: /Save (profile|changes)/ }).click(),
  ]);
  await page.getByRole('link', { name: 'Routines', exact: true }).click();
  await expect(
    page.getByText('Your hair profile changed. Give this routine another look.'),
  ).toBeVisible();

  await page.getByRole('link', { name: 'You', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText('Review Wash Routine')).toBeVisible();
});
