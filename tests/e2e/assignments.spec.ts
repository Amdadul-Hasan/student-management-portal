import { expect, test, type Page } from '@playwright/test';
import { selectOption } from './helpers';

const dialog = (page: Page) => page.getByRole('dialog');
const item = (page: Page, title: string) => page.getByRole('listitem').filter({ hasText: title });

test.beforeEach(async ({ page }) => {
  await page.goto('/assignments');
  await expect(page.getByRole('heading', { name: 'Assignments', exact: true })).toBeVisible();
});

test('create, edit, persist across reload, and delete an assignment', async ({ page }) => {
  // Create with markdown preview, team toggle, and file submission type
  await page.getByRole('button', { name: 'Add assignment' }).click();
  await dialog(page).getByLabel('Title').fill('E2E Lab Report');
  await dialog(page).getByLabel('Due date').fill('2099-06-15T14:30');
  await dialog(page).getByLabel('Max marks').fill('25');
  await selectOption(dialog(page), 'Submission type', 'File');
  await dialog(page).getByLabel('Team assignment').check();
  await dialog(page).getByLabel('Description (markdown)').fill('# Report\n\n```js\nconsole.log(1);\n```');
  await expect(dialog(page).getByRole('region', { name: 'Markdown preview' }).getByRole('heading', { name: 'Report' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Create' }).click();

  const created = item(page, 'E2E Lab Report');
  await expect(created).toBeVisible();
  await expect(created).toContainText('Team');
  await expect(created).toContainText('File');
  await expect(created).toContainText('25 marks');

  // Persists across reload
  await page.reload();
  await expect(item(page, 'E2E Lab Report')).toBeVisible();

  // Edit title, max marks, and submission type
  await item(page, 'E2E Lab Report').getByRole('button', { name: 'Edit' }).click();
  await expect(dialog(page).getByLabel('Title')).toHaveValue('E2E Lab Report');
  await dialog(page).getByLabel('Title').fill('E2E Final Report');
  await dialog(page).getByLabel('Max marks').fill('40');
  await selectOption(dialog(page), 'Submission type', 'Link');
  await dialog(page).getByLabel('Team assignment').uncheck();
  await dialog(page).getByRole('button', { name: 'Save' }).click();

  const edited = item(page, 'E2E Final Report');
  await expect(edited).toBeVisible();
  await expect(edited).toContainText('Individual');
  await expect(edited).toContainText('Link');
  await expect(edited).toContainText('40 marks');
  await expect(item(page, 'E2E Lab Report')).toHaveCount(0);

  // Cancel delete keeps assignment
  await edited.getByRole('button', { name: 'Delete' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Delete assignment' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(edited).toBeVisible();

  // Confirm delete removes assignment
  await edited.getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(item(page, 'E2E Final Report')).toHaveCount(0);
});

test('shows validation error for whitespace-only title', async ({ page }) => {
  await page.getByRole('button', { name: 'Add assignment' }).click();
  await dialog(page).getByLabel('Title').fill('   ');
  await dialog(page).getByLabel('Due date').fill('2099-06-15T14:30');
  await dialog(page).getByLabel('Max marks').fill('10');
  await dialog(page).getByRole('button', { name: 'Create' }).click();
  await expect(dialog(page).getByRole('alert')).toContainText('title must be a non-empty string');
});
