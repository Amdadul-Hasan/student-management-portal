import { expect, test } from '@playwright/test';
import {
  closeActiveSessions, createExam, seedStudent, selectOption, startSession, studentPage, submitExam,
} from './helpers';

// Section C2 with rolls 4001/4002 is only used here, so session counts are exact.
// Exam totals are global (all exams in the DB), so the possible score is matched loosely.
test('dashboard shows attendance percentage and exam score per student', async ({ page, request, browser, baseURL }) => {
  await closeActiveSessions(request);
  await seedStudent(request, '4001', 'Dash Dana', 'C2');
  await seedStudent(request, '4002', 'Dash Drew', 'C2');

  // Two sessions: Dana attends the first only. Drew never attends.
  const first = await startSession(request, 'C2');
  const danaContext = await studentPage(browser, baseURL, '4001');

  try {
    await danaContext.goto('/attendance');
    await danaContext.getByRole('button', { name: 'Mark present' }).click();
    await expect(danaContext.getByText('Attendance marked for roll 4001')).toBeVisible();
  } finally {
    await danaContext.context().close();
  }

  await request.patch(`/api/sessions/${first.id}/close`);
  const second = await startSession(request, 'C2');
  await request.patch(`/api/sessions/${second.id}/close`);

  const exam = await createExam(request, 'E2E Dashboard Exam', [
    { question: 'Pick one', options: ['yes', 'no'], answer: 0, marks: 4 },
  ]);
  await submitExam(request, exam.share_token, '4001', [0]);

  await page.goto('/dashboard');
  await selectOption(page, 'Section filter', 'C2');

  const overview = page.getByRole('table', { name: 'Student overview' });
  const dana = overview.getByRole('row', { name: /^4001\b/ });
  await expect(dana).toContainText('Dash Dana');
  await expect(dana).toContainText('C2');
  await expect(dana).toContainText('50% (1/2)');
  await expect(dana).toContainText(/\b4 \/ \d+/);

  const drew = overview.getByRole('row', { name: /^4002\b/ });
  await expect(drew).toContainText('0% (0/2)');
  await expect(drew).toContainText(/\b0 \/ \d+/);

  // Other sections are filtered out.
  await expect(page.getByRole('row', { name: /^1101\b/ })).toHaveCount(0);

  const alerts = page.getByRole('region', { name: 'Low attendance alerts' });
  const alertRows = alerts.getByRole('row');
  await expect(alertRows).toHaveCount(3);
  await expect(alertRows.nth(1)).toHaveText('4002Dash DrewC20%');
  await expect(alertRows.nth(2)).toHaveText('4001Dash DanaC250%');
  await page.screenshot({ path: 'test-results/att-04-dashboard.png', fullPage: true });

  // All other sections currently have no closed sessions (this spec runs before sessions specs).
  await selectOption(page, 'Section filter', 'C1');
  await expect(alerts.getByText('No students are below 70%.', { exact: true })).toBeVisible();
  await expect(alerts.getByRole('table')).toHaveCount(0);
});
