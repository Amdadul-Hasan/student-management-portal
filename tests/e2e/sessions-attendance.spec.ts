import { expect, test } from '@playwright/test';
import { closeActiveSessions, markAttendance, publicPage, seedStudent, selectOption, startSession } from './helpers';

// Section B1 with rolls 2001/2002 is only used here; 2003 is in B2 (wrong section).
test.beforeEach(async ({ request }) => {
  await closeActiveSessions(request);
  await seedStudent(request, '2001', 'Present Pat', 'B1');
  await seedStudent(request, '2002', 'Absent Abe', 'B1');
  await seedStudent(request, '2003', 'Wrong Wes', 'B2');
});

test.afterEach(async ({ request }) => {
  await closeActiveSessions(request);
});

test('with no session the public page says nothing is running', async ({ browser, baseURL }) => {
  const student = await publicPage(browser, baseURL);
  await student.goto('/attendance');
  await expect(student.getByText('No attendance session is running right now.')).toBeVisible();
  await student.context().close();
});

test('start a session, students mark attendance, then close it', async ({ page, browser, baseURL }) => {
  await page.goto('/sessions');
  await selectOption(page, 'Section', 'B1');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText(/Active session: B1 \(10 marks\)/)).toBeVisible();
  // The active-session panel shows counts in SessionStats, not a roll-number list.
  const statValue = (label: string) => page.locator('.stat').filter({
    has: page.locator('.stat-label', { hasText: new RegExp(`^${label}$`) }),
  }).locator('.stat-value');
  await expect(statValue('Present')).toHaveText('0');
  await expect(statValue('Absent')).toHaveText('2');

  const student = await publicPage(browser, baseURL);
  await student.goto('/attendance');
  await expect(student.getByText('Section B1 — session is active')).toBeVisible();

  // Unknown roll and a roll from another section are rejected.
  await student.getByPlaceholder('Roll number').fill('999999');
  await student.getByRole('button', { name: 'Mark Present' }).click();
  await expect(student.getByText('Roll number not found')).toBeVisible();

  await student.getByPlaceholder('Roll number').fill('2003');
  await student.getByRole('button', { name: 'Mark Present' }).click();
  await expect(student.getByText("This roll number isn't in the section currently running")).toBeVisible();

  await student.getByPlaceholder('Roll number').fill('2001');
  await student.getByRole('button', { name: 'Mark Present' }).click();
  await expect(student.getByText('Attendance marked for roll 2001')).toBeVisible();
  await student.context().close();

  // The admin page counts who is present and absent (reload instead of waiting for the 5s poll).
  await page.reload();
  await expect(statValue('Present')).toHaveText('1');
  await expect(statValue('Absent')).toHaveText('1');
  await expect(page.getByText('1/2 present').first()).toBeVisible();

  await page.getByRole('button', { name: 'Close Session' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.getByText('Active session')).toHaveCount(0);
  await expect(page.locator('.chip', { hasText: 'closed' }).first()).toBeVisible();
});

test('starting a second session while one is active is rejected', async ({ page, request }) => {
  await startSession(request, 'B1');
  const res = await request.post('/api/sessions', { data: { section: 'B1', max_marks: 5 } });
  expect(res.status()).toBe(409);
  expect((await res.json()).error).toMatch(/already active/);

  await page.goto('/sessions');
  // The start form is hidden while a session is active.
  await expect(page.getByRole('button', { name: 'Close Session' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toHaveCount(0);
});

test('marking attendance twice is harmless', async ({ request }) => {
  await startSession(request, 'B1');
  await markAttendance(request, '2001');
  await markAttendance(request, '2001');
});
