import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import Database from 'better-sqlite3';
import { expect, test } from '@playwright/test';
import { DB_FILE } from './env';
import { publicPage, studentPage } from './helpers';

function seedE2eLab(number: number, title: string): void {
  const db = new Database(DB_FILE);
  try {
    const semester = db.prepare('SELECT id FROM semesters WHERE is_active = 1 LIMIT 1').get() as { id: number } | undefined;
    if (!semester) throw new Error('No active semester in e2e database');
    db.prepare('INSERT OR IGNORE INTO labs (semester_id, phase, number, title, topics, week) VALUES (?, ?, ?, ?, ?, ?)')
      .run(semester.id, 'Phase 1: Development Foundations', number, title, '- Git workflow', null);
  } finally {
    db.close();
  }
}

test.describe.serial('course content management', () => {
  test('redirects non-admin visitors away from /content', async ({ browser, baseURL }) => {
    for (const page of [await publicPage(browser, baseURL), await studentPage(browser, baseURL)]) {
      await page.goto('/content');
      await expect(page).toHaveURL(/\/login$/);
      await page.context().close();
    }
  });

  test('shows empty labs state and manages general library materials', async ({ page }) => {
    await page.goto('/content');
    await expect(page.getByText('No labs yet. Run the seed script from CONT-02')).toBeVisible();

    const lib = page.getByRole('region', { name: 'General resource library' });
    await lib.getByLabel('Category').fill('Docker');
    await lib.getByLabel('Material title').fill('Docker Compose Guide');
    await lib.getByLabel('HTTPS URL').fill('http://insecure.example.com');
    await lib.getByRole('button', { name: 'Add material' }).click();
    await expect(lib.getByRole('alert')).toContainText('https://');

    await lib.getByLabel('HTTPS URL').fill('https://docs.docker.com/compose/');
    await lib.getByRole('button', { name: 'Add material' }).click();
    await expect(lib.getByRole('link', { name: 'Docker Compose Guide' })).toBeVisible();
  });

  test('edits a lab, adds and reorders lab materials, persists across reload, and deletes via dialog', async ({ page }) => {
    seedE2eLab(1, 'Modern Developer Workflow');
    await page.goto('/content');
    const lab1 = page.getByRole('region', { name: 'Lab 1' });

    await lab1.getByLabel('Title', { exact: true }).fill('Modern Developer Workflow (Updated)');
    await lab1.getByLabel('Week').fill('2');
    await lab1.getByLabel('Topics (markdown)').fill('- Git branching\n- Code reviews');
    await lab1.getByRole('button', { name: 'Save lab' }).click();
    await expect(lab1.getByRole('status')).toHaveText('Saved.');

    for (const [cat, title, url] of [
      ['Slides', 'Lab 1 Deck', 'https://example.com/lab1-deck'],
      ['Video', 'Lab 1 Recording', 'https://example.com/lab1-video'],
    ]) {
      await lab1.getByLabel('Category').fill(cat);
      await lab1.getByLabel('Material title').fill(title);
      await lab1.getByLabel('HTTPS URL').fill(url);
      await lab1.getByRole('button', { name: 'Add material' }).click();
      await expect(lab1.getByRole('link', { name: title })).toBeVisible();
    }

    await lab1.getByRole('listitem').nth(1).getByRole('button', { name: 'Move up' }).click();
    await expect(lab1.getByRole('listitem').nth(0)).toContainText('Lab 1 Recording');

    await page.reload();
    const reloaded = page.getByRole('region', { name: 'Lab 1' });
    await expect(reloaded.getByLabel('Title', { exact: true })).toHaveValue('Modern Developer Workflow (Updated)');
    await expect(reloaded.getByLabel('Week')).toHaveValue('2');
    await expect(reloaded.getByRole('listitem').nth(0)).toContainText('Lab 1 Recording');

    const screenshotDir = path.join(__dirname, 'screenshots');
    await mkdir(screenshotDir, { recursive: true });
    await page.screenshot({ path: path.join(screenshotDir, 'course-content.png'), fullPage: true });

    await reloaded.getByRole('listitem').nth(1).getByRole('button', { name: 'Remove' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Remove Lab 1 Deck?');
    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(reloaded.getByRole('link', { name: 'Lab 1 Deck' })).toHaveCount(0);
  });
});
