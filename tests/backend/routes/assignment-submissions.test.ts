import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { SemesterEntity, AssignmentEntity, AssignmentSubmissionEntity } from '../../../backend/src/schemas';
import { expectFailure, expectSuccess, insertRow, insertStudent, useTestApp } from '../helpers';

const t = useTestApp();
let studentAgent: ReturnType<typeof request.agent>;
let studentId: number;

beforeAll(async () => {
  studentAgent = t.admin;
});

beforeEach(async () => {
  await t.db.getRepository(AssignmentSubmissionEntity).clear();
  await t.db.getRepository(AssignmentEntity).clear();
  studentId = await insertStudent(t.db, 'ASG76', 'A1', 'ASG Student');

  const sessionRows = await t.db.query('SELECT sid, data FROM auth_sessions');

  for (const sessionRow of sessionRows) {
    const session = JSON.parse(sessionRow.data);
    session.role = 'student';
    session.is_admin = false;
    session.student_id = studentId;
    session.user_id = null;
    await t.db.query(
      'UPDATE auth_sessions SET data = ? WHERE sid = ?',
      [JSON.stringify(session), sessionRow.sid],
    );
  }
});

async function createAssignment(values: Partial<AssignmentEntity> = {}) {
  const semester = await t.db.getRepository(SemesterEntity).findOneBy({ is_active: true });
  if (!semester) throw new Error('No active semester');

  const id = await insertRow(t.db, AssignmentEntity, {
    semester_id: semester.id,
    title: 'Link assignment',
    description: 'Submit your work',
    due_at: new Date(Date.now() - 60_000).toISOString(),
    max_marks: 100,
    is_team: false,
    submission_type: 'link',
    late_penalty_percent_per_day: 10,
    hard_cutoff_at: null,
    ...values,
  });

  return t.db.getRepository(AssignmentEntity).findOneByOrFail({ id });
}

describe('POST /api/assignments/:id/submission', () => {
  it('rejects an unauthenticated request', async () => {
    const assignment = await createAssignment();
    expectFailure(
      await request(t.app).post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com' }),
      401,
      'Not authenticated',
    );
  });

  it('creates a valid HTTPS submission', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() + 60_000).toISOString(),
    });

    const data = expectSuccess(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/work' }),
      201,
    );

    expect(data).toMatchObject({
      assignment_id: assignment.id,
      student_id: studentId,
      url: 'https://example.com/work',
      penalty_percent: 0,
    });
  });

  it('rejects javascript and HTTP URLs', async () => {
    const assignment = await createAssignment();

    expectFailure(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'javascript:alert(1)' }),
      400,
    );
    expectFailure(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'http://example.com' }),
      400,
    );
  });

  it('saves a late penalty', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
      late_penalty_percent_per_day: 15,
    });

    const data = expectSuccess(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/late' }),
      201,
    );

    expect(data.penalty_percent).toBe(30);
  });

  it('closes submissions after the hard cutoff', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      hard_cutoff_at: new Date(Date.now() - 60_000).toISOString(),
    });

    expectFailure(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/closed' }),
      403,
      'Submissions are closed for this assignment',
    );
  });

  it('allows replacing an on-time submission and resets the penalty', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    });

    expectSuccess(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/first' }),
      201,
    );
    const replacement = expectSuccess(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/second' }),
      200,
    );

    expect(replacement.url).toBe('https://example.com/second');
    expect(replacement.penalty_percent).toBe(0);
  });

  it('locks an existing submission after it was submitted late', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() - 60_000).toISOString(),
    });

    await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/late' });

    expectFailure(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/replace' }),
      409,
    );
  });

  it('locks a graded submission', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    });

    await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/work' });
    await t.db.getRepository(AssignmentSubmissionEntity).update(
      { assignment_id: assignment.id, student_id: studentId },
      { marks: 80 },
    );

    expectFailure(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/new' }),
      409,
    );
  });

  it('rejects team and file assignments', async () => {
    const team = await createAssignment({ is_team: true });
    const file = await createAssignment({ submission_type: 'file' });

    expectFailure(
      await studentAgent.post(`/api/assignments/${team.id}/submission`).send({ url: 'https://example.com/team' }),
      400,
    );
    expectFailure(
      await studentAgent.post(`/api/assignments/${file.id}/submission`).send({ url: 'https://example.com/file' }),
      400,
    );
  });

  it('returns 404 for assignments in another semester', async () => {
    const otherSemester = await t.db.getRepository(SemesterEntity).save({
      term: 'Spring',
      year: 1999,
      is_active: false,
      is_archived: false,
    });
    const assignment = await createAssignment({ semester_id: otherSemester.id });

    expectFailure(
      await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/other' }),
      404,
    );
  });
});

describe('GET /api/me/assignments', () => {
  it('includes the student submission or null', async () => {
    const assignment = await createAssignment({
      due_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    });

    let list = expectSuccess(await studentAgent.get('/api/me/assignments'));
    expect(list[0].submission).toBeNull();

    await studentAgent.post(`/api/assignments/${assignment.id}/submission`).send({ url: 'https://example.com/list' });
    list = expectSuccess(await studentAgent.get('/api/me/assignments'));

    expect(list[0].submission).toMatchObject({ url: 'https://example.com/list', student_id: studentId });
    expect(expectSuccess(await studentAgent.get(`/api/me/assignments/${assignment.id}`))).toMatchObject({
      id: assignment.id,
      submission: { url: 'https://example.com/list' },
    });
  });
});
