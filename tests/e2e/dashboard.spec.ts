import { expect, test } from '@playwright/test';
import { WEB_URL } from './ports';
import {
  closeActiveSessions, createExam, markAttendance, seedStudent, selectOption, startSession, submitExam,
} from './helpers';

// Section C2 with rolls 4001/4002 is only used here, so session counts are exact.
// Exam totals are global (all exams in the DB), so the possible score is matched loosely.
test('dashboard shows attendance percentage and exam score per student', async ({ page, request }) => {
  await closeActiveSessions(request);
  await seedStudent(request, '4001', 'Dash Dana', 'C2');
  await seedStudent(request, '4002', 'Dash Drew', 'C2');

  // Two sessions: Dana attends the first only. Drew never attends.
  const first = await startSession(request, 'C2');
  await markAttendance(request, '4001');
  await request.patch(`${WEB_URL}/api/sessions/${first.id}/close`);
  const second = await startSession(request, 'C2');
  await request.patch(`${WEB_URL}/api/sessions/${second.id}/close`);

  const exam = await createExam(request, 'E2E Dashboard Exam', [
    { question: 'Pick one', options: ['yes', 'no'], answer: 0, marks: 4 },
  ]);
  await submitExam(request, exam.share_token, '4001', [0]);

  await page.goto('/dashboard');
  await selectOption(page, 'Section filter', 'C2');

  const dana = page.getByRole('row', { name: /^4001\b/ });
  await expect(dana).toContainText('Dash Dana');
  await expect(dana).toContainText('C2');
  await expect(dana).toContainText('50% (1/2)');
  await expect(dana).toContainText(/\b4 \/ \d+/);

  const drew = page.getByRole('row', { name: /^4002\b/ });
  await expect(drew).toContainText('0% (0/2)');
  await expect(drew).toContainText(/\b0 \/ \d+/);

  // Other sections are filtered out.
  await expect(page.getByRole('row', { name: /^1101\b/ })).toHaveCount(0);
});
