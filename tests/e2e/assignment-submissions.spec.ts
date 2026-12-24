import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import cookieSignature from 'cookie-signature';
import { expect, test } from '@playwright/test';
import { DB_FILE } from './env';
import { WEB_URL } from './ports';

test('student can view statuses, submit, and resubmit a link', async ({ browser }) => {
  const db = new Database(DB_FILE);
  db.prepare(
    'INSERT OR IGNORE INTO students (roll_number, name, section) VALUES (?, ?, ?)',
  ).run('ASG76', 'ASG Student', 'A1');
  const studentId = Number(db.prepare(
    'SELECT id FROM students WHERE roll_number = ?',
  ).get('ASG76').id);
  const semester = db.prepare(
    'SELECT id FROM semesters WHERE is_active = 1 LIMIT 1',
  ).get() as { id: number };

  db.prepare('DELETE FROM assignment_submissions').run();
  db.prepare('DELETE FROM assignments').run();

  const now = Date.now();
  const insertAssignment = db.prepare(`
    INSERT INTO assignments (
      semester_id, title, description, due_at, max_marks, is_team,
      submission_type, late_penalty_percent_per_day, hard_cutoff_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const notSubmittedId = Number(insertAssignment.run(
    semester.id,
    'Not submitted assignment',
    'Read **the instructions** and submit.',
    new Date(now + 24 * 60 * 60_000).toISOString(),
    100,
    0,
    'link',
    10,
    null,
    new Date(now).toISOString(),
  ).lastInsertRowid);

  const submittedId = Number(insertAssignment.run(
    semester.id,
    'Submitted assignment',
    'Submit a secure link.',
    new Date(now + 24 * 60 * 60_000).toISOString(),
    100,
    0,
    'link',
    10,
    null,
    new Date(now).toISOString(),
  ).lastInsertRowid);

  const lateId = Number(insertAssignment.run(
    semester.id,
    'Late assignment',
    'This submission was late.',
    new Date(now - 60_000).toISOString(),
    100,
    0,
    'link',
    10,
    null,
    new Date(now).toISOString(),
  ).lastInsertRowid);

  db.prepare(`
    INSERT INTO assignment_submissions (
      assignment_id, student_id, team_id, url, file_path, submitted_at,
      penalty_percent, marks, feedback
    ) VALUES (?, ?, NULL, ?, NULL, ?, ?, NULL, NULL)
  `).run(submittedId, studentId, 'https://example.com/submitted', new Date(now - 60_000).toISOString(), 0);

  db.prepare(`
    INSERT INTO assignment_submissions (
      assignment_id, student_id, team_id, url, file_path, submitted_at,
      penalty_percent, marks, feedback
    ) VALUES (?, ?, NULL, ?, NULL, ?, ?, NULL, NULL)
  `).run(lateId, studentId, 'https://example.com/late', new Date(now).toISOString(), 10);

  const sid = `student-asg76-${Date.now()}`;
  const session = {
    cookie: {
      originalMaxAge: 604800000,
      expires: new Date(now + 604800000).toISOString(),
      secure: false,
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
    },
    is_admin: false,
    role: 'student',
    user_id: null,
    student_id: studentId,
  };

  db.prepare(`
    INSERT OR REPLACE INTO auth_sessions (sid, data, expires_at)
    VALUES (?, ?, ?)
  `).run(sid, JSON.stringify(session), now + 604800000);
  db.close();

  const signed = cookieSignature.sign(sid, 'e2e-session-secret-not-for-production');
  const context = await browser.newContext({
    baseURL: WEB_URL,
    storageState: {
      cookies: [{
        name: 'connect.sid',
        value: `s:${signed}`,
        domain: '127.0.0.1',
        path: '/',
        expires: -1,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax',
      }],
      origins: [],
    },
  });
  const page = await context.newPage();

  await page.goto('/me/assignments');
  await expect(page.getByRole('heading', { name: 'My Assignments' })).toBeVisible();
  await expect(page.getByText('Not submitted', { exact: true })).toBeVisible();
  await expect(page.getByText('Submitted', { exact: true })).toBeVisible();
  await expect(page.getByText('Late', { exact: true })).toBeVisible();

  const screenshotDir = path.join(__dirname, 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, 'asg-07-not-submitted.png'), fullPage: true });

  await page.goto(`/me/assignments/${submittedId}`);
  await expect(page.getByText('https://example.com/submitted')).toBeVisible();
  await page.screenshot({ path: path.join(screenshotDir, 'asg-07-submitted.png'), fullPage: true });

  await page.goto(`/me/assignments/${lateId}`);
  await expect(page.getByText('https://example.com/late')).toBeVisible();
  await page.screenshot({ path: path.join(screenshotDir, 'asg-07-late.png'), fullPage: true });

  await page.goto(`/me/assignments/${notSubmittedId}`);
  await page.getByLabel('Submission URL').fill('https://example.com/first');
  await page.getByRole('button', { name: 'Submit link' }).click();
  await expect(page.getByText('Submission saved.')).toBeVisible();

  await page.getByLabel('Submission URL').fill('https://example.com/replacement');
  await page.getByRole('button', { name: 'Submit link' }).click();
  await expect(page.getByText('Submission saved.')).toBeVisible();
  await expect(page.getByText('https://example.com/replacement')).toBeVisible();

  await context.close();
});
