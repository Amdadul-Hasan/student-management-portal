import { expect, test, type Page } from '@playwright/test';
import { publicPage, seedStudent } from './helpers';

// Section C1 with rolls 3001-3003 is only used here.
const QUESTIONS = [
  { question: 'Capital of France?', options: ['Paris', 'Rome'], answer: 0, marks: 2 },
  { question: 'What is 2+2?', options: ['3', '4'], answer: 1, marks: 3 },
];
const TITLE = 'E2E Quiz One';

test.beforeEach(async ({ request }) => {
  await seedStudent(request, '3001', 'Quiz Quinn', 'C1');
  await seedStudent(request, '3002', 'Quiz Quincy', 'C1');
});

// Shared state: the exam is created once in the first test, the rest reuse its link.
let token = '';

async function takeExam(page: Page, roll: string, answers: [string, string]) {
  await page.goto(`/exam/${token}`);
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
  await page.getByPlaceholder('Roll number').fill(roll);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('radio', { name: answers[0], exact: true }).check();
  await page.getByRole('radio', { name: answers[1], exact: true }).check();
  await page.getByRole('button', { name: 'Submit Exam' }).click();
}

test.describe.serial('exam flow', () => {
  test('create an exam and read its public link', async ({ page }) => {
    await page.goto('/exams');
    await page.getByPlaceholder('Exam title').fill(TITLE);
    await page.locator('textarea').fill(JSON.stringify(QUESTIONS));
    await page.getByRole('button', { name: 'Create Exam' }).click();

    const item = page.getByRole('listitem').filter({ hasText: TITLE });
    await expect(item).toContainText('0 submissions');
    const link = await item.locator('code').innerText();
    expect(link).toMatch(/^\/exam\/[\w-]+$/);
    token = link.replace('/exam/', '');
  });

  test('rejects invalid input when creating an exam', async ({ page }) => {
    await page.goto('/exams');
    await page.getByPlaceholder('Exam title').fill('Broken Exam');
    await page.locator('textarea').fill('not json');
    await page.getByRole('button', { name: 'Create Exam' }).click();
    await expect(page.locator('p.error')).toBeVisible();

    await page.locator('textarea').fill('[]');
    await page.getByRole('button', { name: 'Create Exam' }).click();
    await expect(page.getByText('questions must be a non-empty array')).toBeVisible();
  });

  test('a student submits and sees a full score', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await takeExam(student, '3001', ['Paris', '4']);
    await expect(student.getByText('Your score: 5 / 5')).toBeVisible();
    await student.context().close();
  });

  test('a wrong answer gives a partial score', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await takeExam(student, '3002', ['Rome', '4']);
    await expect(student.getByText('Your score: 3 / 5')).toBeVisible();
    await student.context().close();
  });

  test('submitting twice is rejected', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await takeExam(student, '3001', ['Paris', '4']);
    await expect(student.getByText("You've already submitted this exam")).toBeVisible();
    await student.context().close();
  });

  test('an unknown roll number is rejected', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await takeExam(student, '999999', ['Paris', '4']);
    await expect(student.getByText('Roll number not found')).toBeVisible();
    await student.context().close();
  });

  test('an unknown exam link shows an error', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await student.goto('/exam/does-not-exist');
    await expect(student.getByText('Exam not found')).toBeVisible();
    await student.context().close();
  });

  test('admin sees the scores in the submissions list', async ({ page }) => {
    await page.goto('/exams');
    const item = page.getByRole('listitem').filter({ hasText: TITLE });
    await expect(item).toContainText('2 submissions');
    await item.getByRole('button', { name: 'View submissions' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: '3001 — Quiz Quinn: 5' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: '3002 — Quiz Quincy: 3' })).toBeVisible();
  });
});
