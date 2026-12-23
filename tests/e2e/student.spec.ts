import { expect, test } from '@playwright/test';
import { closeActiveSessions, seedStudent, startSession, studentPage } from './helpers';

let sessionId: number;

test.beforeEach(async ({ request }) => {
  await closeActiveSessions(request);
  await seedStudent(request, '5001', 'Flow First', 'A2');
  await seedStudent(request, '5002', 'Flow Second', 'A2');
  const session = await startSession(request, 'A2');
  sessionId = session.id;
});

test.afterEach(async ({ request }) => {
  await closeActiveSessions(request);
});

test('a linked student marks attendance and sees it in My attendance', async ({ browser, baseURL, request }) => {
  const student = await studentPage(browser, baseURL, '5001');

  try {
    await student.goto('/attendance');
    await expect(student.getByText('Flow First')).toBeVisible();
    await student.getByRole('button', { name: /Mark present/i }).click();
    await expect(student.getByText(/Attendance marked/)).toBeVisible();

    const response = await request.patch(`/api/sessions/${sessionId}/close`);
    expect(response.ok(), await response.text()).toBe(true);

    await student.getByRole('link', { name: 'My attendance', exact: true }).click();
    await expect(student.getByText('100%')).toBeVisible();
    await expect(student.getByRole('row').filter({ hasText: /present/i })).toBeVisible();
  } finally {
    await student.context().close();
  }
});

test('an unlinked student is sent to onboarding and cannot open instructor pages', async ({ browser, baseURL }) => {
  const student = await studentPage(browser, baseURL);

  try {
    await student.goto('/attendance');
    await expect(student).toHaveURL(/\/onboarding$/);

    await student.goto('/students');
    await expect(student).not.toHaveURL(/\/students$/);
    await expect(student.getByRole('heading', { name: 'Students' })).toHaveCount(0);
  } finally {
    await student.context().close();
  }
});
