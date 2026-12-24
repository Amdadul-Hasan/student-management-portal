import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { publicPage, seedStudent, selectOption } from './helpers';

// Section C1 with rolls 3001-3003 is only used here.
const QUESTIONS = [
  { question: 'Capital of France?', options: ['Paris', 'Rome'], answer: 0, marks: 2 },
  { question: 'What is 2+2?', options: ['3', '4'], answer: 1, marks: 3 },
];
const TITLE = 'E2E Quiz One';

// datetime-local value (local time, no offset) m minutes from now
const localInput = (m: number) => {
  const d = new Date(Date.now() + m * 60_000 - new Date().getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

async function fillQuestions(page: Page) {
  for (const [i, q] of QUESTIONS.entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Add question' }).click();
    const group = page.getByRole('group', { name: `Question ${i + 1}`, exact: true });
    await group.getByLabel(`Question ${i + 1} text`).fill(q.question);
    for (const [j, option] of q.options.entries()) {
      await group.getByLabel(`Question ${i + 1} option ${j + 1}`, { exact: true }).fill(option);
    }
    await group.getByRole('radio', { name: `Correct option ${q.answer + 1}` }).check();
    await group.getByLabel(`Question ${i + 1} marks`).fill(String(q.marks));
  }
}

test.beforeEach(async ({ request }) => {
  await seedStudent(request, '3001', 'Quiz Quinn', 'C1');
  await seedStudent(request, '3002', 'Quiz Quincy', 'C1');
});

// Shared state: the exam is created once in the first test, the rest reuse its link.
let token = '';

async function startExam(page: Page, roll: string) {
  await page.goto(`/exam/${token}`);
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
  await page.getByPlaceholder('Roll number').fill(roll);
  await page.getByRole('button', { name: 'Start' }).click();
}

async function takeExam(page: Page, roll: string, answers: [string, string]) {
  await startExam(page, roll);
  await expect(page.getByText('Time left')).toBeVisible();
  await page.getByRole('radio', { name: answers[0], exact: true }).check();
  await page.getByRole('radio', { name: answers[1], exact: true }).check();
  await page.getByRole('button', { name: 'Submit Exam' }).click();
}

test.describe.serial('exam flow', () => {
  test('create an exam and read its public link', async ({ page }) => {
    await page.goto('/exams');
    await page.getByPlaceholder('Exam title').fill(TITLE);
    await page.getByLabel('Opens at').fill(localInput(-1));
    await page.getByLabel('Closes at').fill(localInput(60));
    await fillQuestions(page);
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
    await page.getByLabel('Opens at').fill(localInput(-1));
    await page.getByLabel('Closes at').fill(localInput(60));
    await page.getByRole('button', { name: 'Create Exam' }).click();
    await expect(page.locator('p.error')).toContainText('question');

    await page.getByRole('button', { name: 'Remove question' }).click();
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

  test('starting again after submitting is rejected', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await startExam(student, '3001');
    await expect(student.getByText("You've already submitted this exam")).toBeVisible();
    await student.context().close();
  });

  test('an unknown roll number is rejected', async ({ browser, baseURL }) => {
    const student = await publicPage(browser, baseURL);
    await startExam(student, '999999');
    await expect(student.getByText('Roll number not found')).toBeVisible();
    await student.context().close();
  });

  test('picked answers survive a reload until submit', async ({ browser, baseURL, request }) => {
    await seedStudent(request, '3003', 'Quiz Quill', 'C1');
    const student = await publicPage(browser, baseURL);
    await startExam(student, '3003');
    await student.getByRole('radio', { name: 'Paris', exact: true }).check();

    await startExam(student, '3003');
    await expect(student.getByRole('radio', { name: 'Paris', exact: true })).toBeChecked();
    await student.getByRole('radio', { name: '4', exact: true }).check();
    await student.getByRole('button', { name: 'Submit Exam' }).click();
    await expect(student.getByText('Your score: 5 / 5')).toBeVisible();
    expect(await student.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('exam-answers:')))).toEqual([]);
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
    await expect(item).toContainText('3 submissions');
    await item.getByRole('link', { name: 'View submissions' }).click();
    await expect(page.getByRole('heading', { name: 'Submissions' })).toBeVisible();
    const row1 = page.getByRole('listitem').filter({ hasText: '3001' });
    await expect(row1).toContainText('Quiz Quinn');
    await expect(row1).toContainText('5 marks');
    const row2 = page.getByRole('listitem').filter({ hasText: '3002' });
    await expect(row2).toContainText('Quiz Quincy');
    await expect(row2).toContainText('3 marks');
  });
});

test('EXAM-04: multiple-answer builder and exam browser evidence', async ({ page, request, browser, baseURL }) => {
  const screenshotDir = path.join(__dirname, 'screenshots');
  await mkdir(screenshotDir, { recursive: true });
  await seedStudent(request, '3005', 'Multiple Answer Exact', 'C1');
  await seedStudent(request, '3006', 'Multiple Answer Partial', 'C1');

  await page.goto('/exams');
  await page.getByPlaceholder('Exam title').fill('E2E Select All Exam');
  await page.getByLabel('Opens at').fill(localInput(-1));
  await page.getByLabel('Closes at').fill(localInput(60));

  const question = page.getByRole('group', { name: 'Question 1', exact: true });
  await selectOption(question, 'Question 1 type', 'Select all that apply');
  await question.getByLabel('Question 1 text').fill('Which values are primary colours?');
  await question.getByLabel('Question 1 option 1', { exact: true }).fill('Red');
  await question.getByLabel('Question 1 option 2', { exact: true }).fill('Green');
  await question.getByRole('button', { name: 'Add option' }).click();
  await question.getByLabel('Question 1 option 3', { exact: true }).fill('Blue');
  await question.getByRole('checkbox', { name: 'Correct option 1' }).check();
  await question.getByRole('checkbox', { name: 'Correct option 3' }).check();
  await question.getByLabel('Question 1 marks').fill('4');
  await page.screenshot({
    path: path.join(screenshotDir, 'exam-multiple-builder.png'),
    fullPage: true,
  });

  await page.getByRole('button', { name: 'Create Exam' }).click();
  const item = page.getByRole('listitem').filter({ hasText: 'E2E Select All Exam' });
  await expect(item).toBeVisible();
  const link = await item.locator('code').innerText();
  expect(link).toMatch(/^\/exam\/[\w-]+$/);

  const exactStudent = await publicPage(browser, baseURL);
  try {
    await exactStudent.goto(link);
    await exactStudent.getByPlaceholder('Roll number').fill('3005');
    await exactStudent.getByRole('button', { name: 'Start' }).click();
    await expect(exactStudent.getByText('Select all that apply')).toBeVisible();

    await exactStudent.getByRole('checkbox', { name: 'Red', exact: true }).check();
    await exactStudent.screenshot({
      path: path.join(screenshotDir, 'exam-multiple-partial-selection.png'),
      fullPage: true,
    });

    await exactStudent.getByRole('checkbox', { name: 'Blue', exact: true }).check();
    await exactStudent.screenshot({
      path: path.join(screenshotDir, 'exam-multiple-exact-selection.png'),
      fullPage: true,
    });
    await exactStudent.getByRole('button', { name: 'Submit Exam' }).click();
    await expect(exactStudent.getByText('Your score: 4 / 4')).toBeVisible();
    await exactStudent.screenshot({
      path: path.join(screenshotDir, 'exam-multiple-exact-score.png'),
      fullPage: true,
    });
  } finally {
    await exactStudent.context().close();
  }

  const partialStudent = await publicPage(browser, baseURL);
  try {
    await partialStudent.goto(link);
    await partialStudent.getByPlaceholder('Roll number').fill('3006');
    await partialStudent.getByRole('button', { name: 'Start' }).click();
    await partialStudent.getByRole('checkbox', { name: 'Red', exact: true }).check();
    await partialStudent.getByRole('button', { name: 'Submit Exam' }).click();
    await expect(partialStudent.getByText('Your score: 0 / 4')).toBeVisible();
    await partialStudent.screenshot({
      path: path.join(screenshotDir, 'exam-multiple-all-or-nothing-score.png'),
      fullPage: true,
    });
  } finally {
    await partialStudent.context().close();
  }
});

test('EXAM-01: edit a future exam, preserve its link, then lock its grading fields once opened', async ({ page, request, browser, baseURL }) => {
  const originalTitle = 'E2E Editable Future Exam';
  const updatedTitle = 'E2E Editable Updated Exam';
  const correctedTitle = 'E2E Editable Corrected Exam';
  await page.goto('/exams');
  await page.getByPlaceholder('Exam title').fill(originalTitle);
  await page.getByLabel('Opens at').fill(localInput(30));
  await page.getByLabel('Closes at').fill(localInput(90));
  await fillQuestions(page);
  await page.getByRole('button', { name: 'Create Exam' }).click();

  const item = page.getByRole('listitem').filter({ hasText: originalTitle });
  await expect(item).toBeVisible();
  const link = await item.locator('code').innerText();
  await item.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByPlaceholder('Exam title')).toHaveValue(originalTitle);
  const first = page.getByRole('group', { name: 'Question 1', exact: true });
  await expect(first.getByLabel('Question 1 text')).toHaveValue(QUESTIONS[0].question);
  await expect(first.getByLabel('Question 1 marks')).toBeEnabled();
  await first.getByRole('radio', { name: 'Correct option 2' }).check();
  await first.getByLabel('Question 1 marks').fill('4');
  await first.getByRole('button', { name: 'Add option' }).click();
  await first.getByLabel('Question 1 option 3', { exact: true }).fill('Berlin');
  await page.getByPlaceholder('Exam title').fill(updatedTitle);
  await page.getByRole('button', { name: 'Save Changes' }).click();

  const updated = page.getByRole('listitem').filter({ hasText: updatedTitle });
  await expect(updated.locator('code')).toHaveText(link);
  await updated.getByRole('button', { name: 'Edit' }).click();
  await expect(first.getByRole('radio', { name: 'Correct option 2' })).toBeChecked();
  await expect(first.getByLabel('Question 1 marks')).toHaveValue('4');
  await expect(first.getByLabel('Question 1 option 3', { exact: true })).toHaveValue('Berlin');
  await page.getByLabel('Opens at').fill(localInput(-2));
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('button', { name: 'Create Exam' })).toBeVisible();

  await updated.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByText(/Changing answers or marks will regrade existing submissions/)).toBeVisible();
  await expect(page.getByLabel('Opens at')).toBeDisabled();
  await expect(page.getByLabel('Closes at')).toBeDisabled();
  await expect(first.getByLabel('Question 1 marks')).toBeEnabled();
  await expect(first.getByRole('radio', { name: 'Correct option 2' })).toBeEnabled();
  await expect(first.getByRole('button', { name: 'Add option' })).toBeDisabled();
  await expect(first.getByRole('button', { name: 'Remove option 3' })).toBeDisabled();
  await expect(first.getByRole('button', { name: 'Remove question' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Add question' })).toBeDisabled();
  const questionText = first.getByLabel('Question 1 text', { exact: true });
  const optionText = first.getByLabel('Question 1 option 2', { exact: true });
  await expect(questionText).toBeEditable();
  await expect(optionText).toBeEditable();
  await expect(optionText).toHaveValue('Rome');
  await questionText.fill('Corrected question wording?');
  await optionText.fill('Rome corrected');
  await page.getByPlaceholder('Exam title').fill(correctedTitle);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: correctedTitle }).locator('code')).toHaveText(link);

  await seedStudent(request, '3004', 'Edit Exam Student', 'C1');
  const student = await publicPage(browser, baseURL);
  try {
    await student.goto(link);
    await expect(student.getByRole('heading', { name: correctedTitle })).toBeVisible();
    await student.getByPlaceholder('Roll number').fill('3004');
    await student.getByRole('button', { name: 'Start' }).click();
    await expect(student.getByText('Corrected question wording?')).toBeVisible();
    await student.getByRole('radio', { name: 'Rome corrected', exact: true }).check();
    await student.getByRole('radio', { name: '4', exact: true }).check();
    await student.getByRole('button', { name: 'Submit Exam' }).click();
    await expect(student.getByText('Your score: 7 / 7')).toBeVisible();
  } finally {
    await student.context().close();
  }
});

test('EXAM-02: confirm regrading when changing answers and marks after start', async ({ page, request, browser, baseURL }) => {
  const title = 'E2E Regrade Exam';
  await seedStudent(request, '3005', 'Regrade Alice', 'C1');
  await seedStudent(request, '3006', 'Regrade Bob', 'C1');

  await page.goto('/exams');
  await page.getByPlaceholder('Exam title').fill(title);
  await page.getByLabel('Opens at').fill(localInput(-1));
  await page.getByLabel('Closes at').fill(localInput(60));
  await fillQuestions(page);
  await page.getByRole('button', { name: 'Create Exam' }).click();

  const item = page.getByRole('listitem').filter({ hasText: title });
  await expect(item).toBeVisible();
  const link = await item.locator('code').innerText();

  const submitAs = async (roll: string, answers: [string, string]) => {
    const student = await publicPage(browser, baseURL);
    try {
      await student.goto(link);
      await student.getByPlaceholder('Roll number').fill(roll);
      await student.getByRole('button', { name: 'Start' }).click();
      await student.getByRole('radio', { name: answers[0], exact: true }).check();
      await student.getByRole('radio', { name: answers[1], exact: true }).check();
      await student.getByRole('button', { name: 'Submit Exam' }).click();
      await expect(student.getByText(/Your score:/)).toBeVisible();
    } finally {
      await student.context().close();
    }
  };

  // Original key: Paris (2 marks), 4 (3 marks) -> Alice: 5, Bob: 3
  await submitAs('3005', ['Paris', '4']);
  await submitAs('3006', ['Rome', '4']);

  await page.goto('/exams');
  await item.getByRole('button', { name: 'Edit' }).click();
  const first = page.getByRole('group', { name: 'Question 1', exact: true });
  await first.getByRole('radio', { name: 'Correct option 2' }).check();
  await first.getByLabel('Question 1 marks').fill('4');
  await page.getByRole('button', { name: 'Save Changes' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('regrade 2 submissions');
  await dialog.getByRole('button', { name: 'Save and regrade' }).click();

  await expect(page.getByText('Regraded 2 submissions.')).toBeVisible();
  await item.getByRole('link', { name: 'View submissions' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: '3005' })).toContainText('3 marks');
  await expect(page.getByRole('listitem').filter({ hasText: '3006' })).toContainText('7 marks');
});
