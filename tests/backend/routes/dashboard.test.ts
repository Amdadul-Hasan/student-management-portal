import { describe, expect, it } from 'vitest';
import request from 'supertest';
import type { DashboardData, Section } from 'portal-shared';
import { expectFailure, expectSuccess, insertStudent, useTestApp, insertRow } from '../helpers';
import { AttendanceEntity, ExamEntity, ExamSubmissionEntity, SessionEntity } from '../../../backend/src/schemas';

const t = useTestApp();

async function closedSessions(section: Section, held: number, student: number, attended: number) {
  for (let i = 0; i < held; i++) {
    const session_id = await insertRow(t.db, SessionEntity, { section, max_marks: 10, status: 'closed' });
    if (i < attended) await insertRow(t.db, AttendanceEntity, { session_id, student_id: student });
  }
}

interface Row {
  roll_number: string;
  [key: string]: unknown;
}

describe('GET /api/dashboard', () => {
  it('requires admin', async () => {
    expectFailure(await request(t.app).get('/api/dashboard'), 401, 'Not authenticated');
  });

  it('aggregates attendance and exam totals per student', async () => {
    // Two students in A1, one session, one present.
    const alice = await insertStudent(t.db, '1', 'A1', 'Alice');
    await insertStudent(t.db, '2', 'A1', 'Bob');
    const sessionId = await insertRow(t.db, SessionEntity, { section: 'A1', max_marks: 10, status: 'closed' });
    await insertRow(t.db, AttendanceEntity, { session_id: sessionId, student_id: alice });

    // One exam worth 5 marks total, Alice scores 5.
    const questions = JSON.stringify([{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 5 }]);
    const examId = await insertRow(t.db, ExamEntity, { title: 'Quiz', questions, share_token: 'tok1' });
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: examId, student_id: alice, answers: '[0]', score: 5 });

    const { rows: data }: { rows: Row[] } = expectSuccess(await t.admin.get('/api/dashboard?section=A1'));
    const aliceRow = data.find((r) => r.roll_number === '1')!;
    const bobRow = data.find((r) => r.roll_number === '2')!;

    expect(aliceRow).toMatchObject({
      name: 'Alice',
      section: 'A1',
      sessions_present: 1,
      sessions_total: 1,
      attendance_pct: 100,
      total_score: 5,
      total_possible: 5,
    });
    expect(bobRow).toMatchObject({ sessions_present: 0, attendance_pct: 0, total_score: 0, total_possible: 5 });
  });

  it('rounds the attendance percentage and sums marks across exams', async () => {
    const alice = await insertStudent(t.db, '1', 'A1');
    const ids: number[] = [];
    for (let i = 0; i < 3; i++) {
      const id = await insertRow(t.db, SessionEntity, { section: 'A1', max_marks: 10, status: 'closed' });
      ids.push(id);
    }
    await insertRow(t.db, AttendanceEntity, { session_id: ids[0], student_id: alice });
    // another section's sessions do not count towards Alice's total
    await insertRow(t.db, SessionEntity, { section: 'B1', max_marks: 10, status: 'closed' });

    const q = (marks: number) => JSON.stringify([{ question: 'Q', options: ['A', 'B'], answer: 0, marks }]);
    const e1 = await insertRow(t.db, ExamEntity, { title: 'E1', questions: q(2), share_token: 't1' });
    const e2 = await insertRow(t.db, ExamEntity, { title: 'E2', questions: q(3), share_token: 't2' });
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: e1, student_id: alice, answers: '[0]', score: 2 });
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: e2, student_id: alice, answers: '[1]', score: 0 });

    const { rows: [row] } = expectSuccess(await t.admin.get('/api/dashboard'));
    expect(row).toMatchObject({ sessions_present: 1, sessions_total: 3, attendance_pct: 33, total_score: 2, total_possible: 5 });
  });

  it('without a section returns everyone ordered by section then roll number', async () => {
    await insertStudent(t.db, '2', 'B1');
    await insertStudent(t.db, '3', 'A1');
    await insertStudent(t.db, '1', 'A1');
    for (const url of ['/api/dashboard', '/api/dashboard?section=']) {
      const { rows: data }: { rows: Row[] } = expectSuccess(await t.admin.get(url));
      expect(data.map((r) => r.roll_number)).toEqual(['1', '3', '2']);
    }
  });

  it('an unknown section is not an error, it matches nobody', async () => {
    await insertStudent(t.db, '1', 'A1');
    expect(expectSuccess(await t.admin.get('/api/dashboard?section=Z9'))).toEqual({ rows: [], low_attendance: [] });
  });

  it('returns an empty list and zero totals with no data', async () => {
    expect(expectSuccess(await t.admin.get('/api/dashboard'))).toEqual({ rows: [], low_attendance: [] });
    await insertStudent(t.db, '1', 'A1');
    const { rows: [row], low_attendance } = expectSuccess(await t.admin.get('/api/dashboard'));
    expect(low_attendance).toEqual([]);
    expect(row).toMatchObject({ sessions_total: 0, attendance_pct: 0, total_score: 0, total_possible: 0 });
  });

  it('rejects a repeated section query parameter with 400', async () => {
    expectFailure(await t.admin.get('/api/dashboard?section=A1&section=B1'), 400);
  });

  it('excludes exactly 70%, includes rounded 69%, and filters alerts by section', async () => {
    const atThreshold = await insertStudent(t.db, '1001', 'A1');
    const belowThreshold = await insertStudent(t.db, '1002', 'B1');
    await closedSessions('A1', 10, atThreshold, 7);
    await closedSessions('B1', 13, belowThreshold, 9);
    const expected = [{ student_id: belowThreshold, roll_number: '1002', name: 'Student 1002', section: 'B1', percentage: 69 }];
    expect(expectSuccess(await t.admin.get('/api/dashboard')).low_attendance).toEqual(expected);
    expect(expectSuccess(await t.admin.get('/api/dashboard?section=A1')).low_attendance).toEqual([]);
    expect(expectSuccess(await t.admin.get('/api/dashboard?section=B1')).low_attendance).toEqual(expected);
  });

  it('compares the rounded percentage so 69.5% is not flagged', async () => {
    const student = await insertStudent(t.db, '1001');
    await closedSessions('A1', 200, student, 139);
    expect(expectSuccess(await t.admin.get('/api/dashboard')).low_attendance).toEqual([]);
  });

  it('ignores active sessions and their attendance without changing main table counts', async () => {
    const present = await insertStudent(t.db, '1001');
    const absent = await insertStudent(t.db, '1002');
    await closedSessions('A1', 10, present, 7);
    const active = await insertRow(t.db, SessionEntity, { section: 'A1', max_marks: 10, status: 'active' });
    await insertRow(t.db, AttendanceEntity, { session_id: active, student_id: absent });
    const data: DashboardData = expectSuccess(await t.admin.get('/api/dashboard'));
    expect(data.low_attendance).toEqual([
      { student_id: absent, roll_number: '1002', name: 'Student 1002', section: 'A1', percentage: 0 },
    ]);
    expect(data.rows[0]).toMatchObject({ sessions_total: 11, sessions_present: 7, attendance_pct: 64 });
    expect(data.rows[1]).toMatchObject({ sessions_total: 11, sessions_present: 1, attendance_pct: 9 });
  });

  it('returns no alerts for a section with only active sessions', async () => {
    await insertStudent(t.db, '1001', 'B1');
    await insertRow(t.db, SessionEntity, { section: 'B1', max_marks: 10, status: 'active' });
    const data: DashboardData = expectSuccess(await t.admin.get('/api/dashboard?section=B1'));
    expect(data.rows).toHaveLength(1);
    expect(data.low_attendance).toEqual([]);
  });

  it('sorts alerts by percentage, then roll number, including across sections', async () => {
    const half = await insertStudent(t.db, '1001', 'A1');
    await insertStudent(t.db, '1003', 'A1');
    const zero = await insertStudent(t.db, '1002', 'B1');
    await closedSessions('A1', 2, half, 1);
    await closedSessions('B1', 1, zero, 0);
    const data: DashboardData = expectSuccess(await t.admin.get('/api/dashboard'));
    expect(data.low_attendance.map((r) => [r.roll_number, r.percentage])).toEqual([
      ['1002', 0], ['1003', 0], ['1001', 50],
    ]);
  });
});
