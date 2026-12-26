import { expect, test, type Page } from '@playwright/test';
import { selectOption } from './helpers';

// Rolls 11xx are only used here. Students page starts on section A1.
const dialog = (page: Page) => page.getByRole('dialog');
const row = (page: Page, roll: string) => page.getByRole('row', { name: new RegExp(`^${roll}\\b`) });

async function addStudent(page: Page, roll: string, name: string, email = '') {
  await page.getByRole('button', { name: 'Add student' }).click();
  await dialog(page).getByPlaceholder('Roll number').fill(roll);
  await dialog(page).getByPlaceholder('Name').fill(name);
  if (email) await dialog(page).getByPlaceholder('Email (optional)').fill(email);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/students');
  await expect(page.getByRole('heading', { name: 'Students' })).toBeVisible();
});

test('add a student, then reject a duplicate roll number', async ({ page }) => {
  await addStudent(page, '1101', 'Alice Add', 'alice@example.com');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(row(page, '1101')).toContainText('Alice Add');
  await expect(row(page, '1101')).toContainText('alice@example.com');

  await addStudent(page, '1101', 'Someone Else');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog(page).getByText('Roll number 1101 already exists')).toBeVisible();
});

test('shows a validation error for a missing roll number', async ({ page }) => {
  await page.getByRole('button', { name: 'Add student' }).click();
  await dialog(page).getByPlaceholder('Name').fill('No Roll');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog(page).getByText(/roll_number is (required|not allowed to be empty)/)).toBeVisible();
});

test('edit a student', async ({ page }) => {
  await addStudent(page, '1102', 'Edit Me');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(row(page, '1102')).toBeVisible();

  await row(page, '1102').getByRole('button', { name: 'Edit' }).click();
  await expect(dialog(page).getByPlaceholder('Name')).toHaveValue('Edit Me');
  await dialog(page).getByPlaceholder('Name').fill('Edited Name');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(row(page, '1102')).toContainText('Edited Name');
  await expect(page.getByText('Edit Me')).toHaveCount(0);
});

test('search by roll number and filter by section', async ({ page }) => {
  await addStudent(page, '1103', 'Search A1');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await addStudent(page, '1104', 'Other A1');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(row(page, '1104')).toBeVisible();

  await page.getByPlaceholder('Search by roll number').fill('1103');
  await expect(row(page, '1103')).toBeVisible();
  await expect(row(page, '1104')).toHaveCount(0);
  await page.getByPlaceholder('Search by roll number').clear();

  // A student in section B2 only shows up after switching the section filter.
  await addStudent(page, '1105', 'Bee Two');
  await selectOption(dialog(page), 'Student section', 'B2');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(row(page, '1105')).toHaveCount(0);

  await selectOption(page, 'Section', 'B2');
  await expect(row(page, '1105')).toBeVisible();
  await expect(row(page, '1103')).toHaveCount(0);
});

test('bulk import adds students and skips existing roll numbers', async ({ page }) => {
  await page.getByRole('button', { name: 'Bulk import' }).click();
  await dialog(page).locator('textarea').fill('1106,A1,bulk1@example.com,Bulk One\n1107,A1,,Bulk Two');
  await dialog(page).getByRole('button', { name: 'Import' }).click();
  await expect(row(page, '1106')).toContainText('Bulk One');
  await expect(row(page, '1107')).toContainText('Bulk Two');

  // Importing the same roll again is not an error and does not change the name.
  await page.getByRole('button', { name: 'Bulk import' }).click();
  await dialog(page).locator('textarea').fill('1106,A1,,Renamed');
  await dialog(page).getByRole('button', { name: 'Import' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, '1106')).toContainText('Bulk One');
});

test('bulk import rejects a section that does not exist', async ({ page }) => {
  await page.getByRole('button', { name: 'Bulk import' }).click();
  await dialog(page).locator('textarea').fill('1108,Z9,,Bad Section');
  await dialog(page).getByRole('button', { name: 'Import' }).click();
  await expect(dialog(page).getByText(/Section Z9 does not exist for this semester/)).toBeVisible();
});

test('delete asks for confirmation', async ({ page }) => {
  await addStudent(page, '1109', 'Delete Me');
  await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(row(page, '1109')).toBeVisible();

  await row(page, '1109').getByRole('button', { name: 'Delete' }).click();
  await expect(dialog(page)).toContainText('Remove 1109 Delete Me');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, '1109')).toBeVisible();

  await row(page, '1109').getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row(page, '1109')).toHaveCount(0);
});
