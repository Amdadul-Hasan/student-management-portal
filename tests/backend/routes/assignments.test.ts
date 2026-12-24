import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Not } from 'typeorm';
import request from 'supertest';
import { AssignmentEntity, SemesterEntity } from '../../../backend/src/schemas';
import { getActiveSemester } from '../../../backend/src/util/semester';
import { expectFailure, expectSuccess, insertRow, useTestApp } from '../helpers';

const t = useTestApp();
let activeSemesterId = 0;

const baseBody = (overrides: Record<string, unknown> = {}) => ({
  title: 'Essay 1',
  description: '# Essay',
  due_at: '2100-02-01T12:00:00Z',
  max_marks: 20,
  is_team: false,
  submission_type: 'link',
  ...overrides,
});

const makeSemester = (year = 2100) =>
  insertRow(t.db, SemesterEntity, { term: 'Spring', year });

const insertAssignment = (values: Partial<AssignmentEntity> = {}) =>
  insertRow(t.db, AssignmentEntity, {
    semester_id: activeSemesterId,
    title: 'Essay 1',
    description: '',
    due_at: '2100-01-01T00:00:00Z',
    max_marks: 10,
    is_team: false,
    submission_type: 'link',
    ...values,
  });

beforeAll(async () => {
  activeSemesterId = (await getActiveSemester(t.db))!.id;
});

beforeEach(async () => {
  await t.db.getRepository(SemesterEntity).delete({ id: Not(activeSemesterId) });
  await t.db.getRepository(SemesterEntity).update({ id: activeSemesterId }, { is_active: true });
});

describe('assignments auth', () => {
  it('every assignments endpoint requires admin', async () => {
    const calls = [
      request(t.app).get('/api/assignments'),
      request(t.app).post('/api/assignments').send(baseBody()),
      request(t.app).put('/api/assignments/1').send(baseBody()),
      request(t.app).delete('/api/assignments/1'),
    ];

    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('GET /api/assignments', () => {
  it('lists the active semester ordered by due date', async () => {
    const otherId = await makeSemester(2100);
    await insertAssignment({ title: 'Later', due_at: '2100-03-01T00:00:00Z' });
    await insertAssignment({ title: 'Earlier', due_at: '2100-01-01T00:00:00Z' });
    await insertAssignment({ semester_id: otherId, title: 'Other', due_at: '2099-01-01T00:00:00Z' });

    const active = expectSuccess(await t.admin.get('/api/assignments'));
    expect(active.map((assignment: { title: string }) => assignment.title)).toEqual(['Earlier', 'Later']);

    const filtered = expectSuccess(await t.admin.get(`/api/assignments?semester_id=${otherId}`));
    expect(filtered.map((assignment: { title: string }) => assignment.title)).toEqual(['Other']);

    const unknown = expectSuccess(await t.admin.get('/api/assignments?semester_id=999'));
    expect(unknown).toEqual([]);
  });

  it('returns an empty list when the active semester has no assignments', async () => {
    expect(expectSuccess(await t.admin.get('/api/assignments'))).toEqual([]);
  });

  it('rejects an invalid semester_id', async () => {
    expectFailure(await t.admin.get('/api/assignments?semester_id=abc'), 400, 'semester_id must be a positive integer');
    expectFailure(await t.admin.get('/api/assignments?semester_id=0'), 400, 'semester_id must be a positive integer');
    expectFailure(await t.admin.get('/api/assignments?semester_id=-1'), 400, 'semester_id must be a positive integer');
    expectFailure(await t.admin.get('/api/assignments?semester_id=1.5'), 400, 'semester_id must be a positive integer');
    expectFailure(await t.admin.get('/api/assignments?semester_id='), 400, 'semester_id must be a positive integer');
  });

  it('returns 404 when there is no active semester', async () => {
    await t.db.getRepository(SemesterEntity).update({ id: activeSemesterId }, { is_active: false });
    expectFailure(await t.admin.get('/api/assignments'), 404, 'No active semester');
  });
});

describe('POST /api/assignments', () => {
  it('creates an assignment in the active semester and stores due_at in UTC', async () => {
    const created = expectSuccess(
      await t.admin.post('/api/assignments').send(baseBody({ due_at: '2100-02-01T12:00:00+06:00' })),
      201,
    );

    expect(created).toMatchObject({
      semester_id: activeSemesterId,
      title: 'Essay 1',
      description: '# Essay',
      due_at: '2100-02-01T06:00:00.000Z',
      max_marks: 20,
      is_team: false,
      submission_type: 'link',
    });
    expect(typeof created.id).toBe('number');
    expect(created.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('fills description and accepts an explicit semester, team and file submission type', async () => {
    const otherId = await makeSemester(2100);
    const created = expectSuccess(
      await t.admin.post('/api/assignments').send({
        semester_id: otherId,
        title: 'Team project',
        due_at: '2100-05-01T00:00:00Z',
        max_marks: 50,
        is_team: true,
        submission_type: 'file',
      }),
      201,
    );

    expect(created).toMatchObject({
      semester_id: otherId,
      title: 'Team project',
      description: '',
      max_marks: 50,
      is_team: true,
      submission_type: 'file',
    });
  });

  it('rejects invalid fields with readable 400 errors', async () => {
    const post = (body: Record<string, unknown>) => t.admin.post('/api/assignments').send(body);

    expectFailure(await post({ ...baseBody(), title: undefined }), 400, 'title is required');
    expectFailure(await post(baseBody({ title: '   ' })), 400, 'title must be a non-empty string');
    expectFailure(await post(baseBody({ description: 5 })), 400, 'description must be a string');
    expectFailure(await post(baseBody({ description: null })), 400, 'description must be a string');
    expectFailure(await post({ ...baseBody(), due_at: undefined }), 400, 'due_at is required');
    expectFailure(await post(baseBody({ due_at: 'tomorrow' })), 400, 'due_at must be an ISO 8601 date-time');
    expectFailure(await post({ ...baseBody(), max_marks: undefined }), 400, 'max_marks is required');
    expectFailure(await post(baseBody({ max_marks: 0 })), 400, 'max_marks must be a positive integer');
    expectFailure(await post(baseBody({ max_marks: 1.5 })), 400, 'max_marks must be a positive integer');
    expectFailure(await post(baseBody({ max_marks: '10' })), 400, 'max_marks must be a positive integer');
    expectFailure(await post(baseBody({ is_team: undefined })), 400, 'is_team is required');
    expectFailure(await post(baseBody({ is_team: 'false' })), 400, 'is_team must be true or false');
    expectFailure(await post({ ...baseBody(), submission_type: undefined }), 400, 'submission_type is required');
    expectFailure(await post(baseBody({ submission_type: 'email' })), 400, 'submission_type must be either link or file');
    expectFailure(await post(baseBody({ semester_id: '2100' })), 400, 'semester_id must be a positive integer');
    expectFailure(await post(baseBody({ semester_id: 999 })), 400, 'Semester 999 not found');

    expect(await t.db.getRepository(AssignmentEntity).count()).toBe(0);
  });

  it('returns 404 when there is no active semester and semester_id is omitted', async () => {
    await t.db.getRepository(SemesterEntity).update({ id: activeSemesterId }, { is_active: false });
    expectFailure(await t.admin.post('/api/assignments').send(baseBody()), 404, 'No active semester');
    expect(await t.db.getRepository(AssignmentEntity).count()).toBe(0);
  });
});

describe('PUT /api/assignments/:id', () => {
  it('updates every editable field and keeps the semester', async () => {
    const id = await insertAssignment();
    const otherId = await makeSemester(2100);
    const updated = expectSuccess(
      await t.admin.put(`/api/assignments/${id}`).send({
        semester_id: otherId,
        title: 'Updated title',
        description: 'Updated description',
        due_at: '2100-04-01T12:00:00+06:00',
        max_marks: 30,
        is_team: true,
        submission_type: 'file',
      }),
    );

    expect(updated).toMatchObject({
      id,
      semester_id: activeSemesterId,
      title: 'Updated title',
      description: 'Updated description',
      due_at: '2100-04-01T06:00:00.000Z',
      max_marks: 30,
      is_team: true,
      submission_type: 'file',
    });
  });

  it('preserves description when omitted on update', async () => {
    const id = await insertAssignment({ description: '# Keep me' });
    const updated = expectSuccess(
      await t.admin.put(`/api/assignments/${id}`).send({
        title: 'Renamed',
        due_at: '2100-04-01T00:00:00Z',
        max_marks: 15,
        is_team: false,
        submission_type: 'link',
      }),
    );

    expect(updated.description).toBe('# Keep me');
  });

  it('returns 404 for an unknown or non-numeric id', async () => {
    expectFailure(await t.admin.put('/api/assignments/999').send(baseBody()), 404, 'Assignment not found');
    expectFailure(await t.admin.put('/api/assignments/abc').send(baseBody()), 404, 'Assignment not found');
  });

  it('rejects invalid fields with 400', async () => {
    const id = await insertAssignment();
    expectFailure(
      await t.admin.put(`/api/assignments/${id}`).send(baseBody({ title: '   ' })),
      400,
      'title must be a non-empty string',
    );
    expectFailure(
      await t.admin.put(`/api/assignments/${id}`).send(baseBody({ description: 5 })),
      400,
      'description must be a string',
    );
    expectFailure(
      await t.admin.put(`/api/assignments/${id}`).send(baseBody({ due_at: 'not-a-date' })),
      400,
      'due_at must be an ISO 8601 date-time',
    );
    expectFailure(
      await t.admin.put(`/api/assignments/${id}`).send(baseBody({ max_marks: 0 })),
      400,
      'max_marks must be a positive integer',
    );
    expectFailure(
      await t.admin.put(`/api/assignments/${id}`).send(baseBody({ is_team: 'true' })),
      400,
      'is_team must be true or false',
    );
    expectFailure(
      await t.admin.put(`/api/assignments/${id}`).send(baseBody({ submission_type: 'email' })),
      400,
      'submission_type must be either link or file',
    );
  });
});

describe('DELETE /api/assignments/:id', () => {
  it('deletes an assignment and returns deleted true', async () => {
    const id = await insertAssignment();
    expect(expectSuccess(await t.admin.delete(`/api/assignments/${id}`))).toEqual({ deleted: true });
    expect(await t.db.getRepository(AssignmentEntity).existsBy({ id })).toBe(false);
    expectFailure(await t.admin.delete(`/api/assignments/${id}`), 404, 'Assignment not found');
  });

  it('returns 404 for an unknown or non-numeric id', async () => {
    expectFailure(await t.admin.delete('/api/assignments/999'), 404, 'Assignment not found');
    expectFailure(await t.admin.delete('/api/assignments/abc'), 404, 'Assignment not found');
  });
});
