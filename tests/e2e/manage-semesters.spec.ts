import { expect, test } from '@playwright/test';
import { selectOption } from './helpers';

test('create semesters, switch the active term and confirm archiving', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Semesters' }).click();
  const year = new Date().getFullYear() + 1;
  const yearInput = page.getByRole('spinbutton', { name: 'Year' });
  await expect(yearInput).toHaveValue(String(year - 1));
  await yearInput.fill(String(year));

  for (const term of ['Spring', 'Fall']) {
    await selectOption(page, 'Term', term);
    await page.getByRole('button', { name: 'Create semester' }).click();
    const row = page.getByRole('row', { name: new RegExp(`${term} ${year}`) });
    await row.getByRole('button', { name: 'Activate' }).click();
    await expect(row.getByText('Active', { exact: true })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Activate' })).toBeDisabled();
  }

  const spring = page.getByRole('row', { name: new RegExp(`Spring ${year}`) });
  const fall = page.getByRole('row', { name: new RegExp(`Fall ${year}`) });
  const dialog = page.getByRole('dialog');
  await spring.getByRole('button', { name: 'Archive' }).click();
  await expect(dialog).toContainText(`Spring ${year}`);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(spring.getByRole('button', { name: 'Activate' })).toBeEnabled();

  await spring.getByRole('button', { name: 'Archive' }).click();
  await dialog.getByRole('button', { name: 'Archive' }).click();
  await expect(spring.getByText('Archived')).toBeVisible();
  await expect(spring.getByRole('button', { name: 'Activate' })).toBeDisabled();
  await expect(spring.getByRole('button', { name: 'Archive' })).toBeDisabled();

  await fall.getByRole('button', { name: 'Archive' }).click();
  await dialog.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByRole('alert')).toHaveText('Activate another semester first');
  await expect(fall.getByText('Active', { exact: true })).toBeVisible();
});

test('retrying a failed refresh shows the saved semester without activating it twice', async ({ page, request }) => {
  const year = new Date().getFullYear() + 2;
  const created = await request.post('/api/semesters', { data: { term: 'Fall', year } });
  expect(created.status()).toBe(201);
  await page.goto('/semesters');
  const row = page.getByRole('row', { name: new RegExp(`Fall ${year}`) });
  await expect(row).toBeVisible();

  // Let the activation succeed, then fail just the following list request.
  let activations = 0;
  page.on('request', (req) => {
    if (req.url().endsWith('/activate')) activations++;
  });
  await page.route('**/api/semesters', (route) => route.fulfill({
    status: 503,
    json: { success: false, data: null, error: 'List temporarily unavailable' },
  }), { times: 1 });
  await row.getByRole('button', { name: 'Activate' }).click();

  await expect(page.getByRole('alert')).toContainText('Change saved');
  await expect(page.getByRole('alert')).toContainText('List temporarily unavailable');
  await expect(page.getByRole('table')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Create semester' })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry loading semesters' }).click();

  await expect(row.getByText('Active', { exact: true })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Activate' })).toBeDisabled();
  await expect(page.getByRole('alert')).toBeHidden();
  expect(activations).toBe(1);
});
