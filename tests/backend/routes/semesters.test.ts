import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Semester } from 'portal-shared';
import { SectionEntity, SemesterEntity } from '../../../backend/src/schemas';
import { expectFailure, expectSuccess, insertRow, useTestApp } from '../helpers';

const t = useTestApp();
const invalidIds = [
  { kind: 'unknown', id: '9999' },
  { kind: 'malformed', id: 'bad' },
  { kind: 'oversized', id: '9'.repeat(320) },
];

// Remove the semester created by the migration so tests don't depend on today's date.
beforeEach(async () => {
  // Sections reference semesters, so they have to go first.
  await t.db.getRepository(SectionEntity).clear();
  await t.db.getRepository(SemesterEntity).clear();
});

describe('semesters auth', () => {
  it('every semesters endpoint requires admin', async () => {
    const calls = [
      request(t.app).get('/api/semesters'),
      request(t.app).post('/api/semesters').send({ term: 'Fall', year: 2026 }),
      request(t.app).patch('/api/semesters/1/activate'),
      request(t.app).patch('/api/semesters/1/archive'),
    ];
    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('GET /api/semesters', () => {
  it('returns an empty list when there are no semesters', async () => {
    expect(expectSuccess(await t.admin.get('/api/semesters'))).toEqual([]);
  });

  it('lists every semester, newest year first and Fall before Spring', async () => {
    const older = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2025, is_archived: true });
    const spring = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2026, is_active: true });
    const fall = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2026 });

    const list: Semester[] = expectSuccess(await t.admin.get('/api/semesters'));
    expect(list.map((semester) => semester.id)).toEqual([fall, spring, older]);
  });
});

describe('POST /api/semesters', () => {
  it('returns the new row with both flags off', async () => {
    const input = { term: 'Spring', year: 2026 };
    const created = expectSuccess(await t.admin.post('/api/semesters').send(input), 201);
    expect(created).toEqual({
      ...input, id: expect.any(Number), created_at: expect.any(String), is_active: false, is_archived: false,
    });
    expect(expectSuccess(await t.admin.get('/api/semesters'))).toEqual([created]);
  });

  it('rejects a duplicate term and year', async () => {
    const input = { term: 'Fall', year: 2026 };
    expectSuccess(await t.admin.post('/api/semesters').send(input), 201);
    expectFailure(await t.admin.post('/api/semesters').send(input), 409, 'Fall 2026 already exists');
  });

  it('requires both fields and a valid term', async () => {
    expectFailure(await t.admin.post('/api/semesters').send({ year: 2026 }), 400, /term/);
    expectFailure(await t.admin.post('/api/semesters').send({ term: 'Fall' }), 400, /year/);
    expectFailure(await t.admin.post('/api/semesters').send({ term: 'Winter', year: 2026 }), 400, /term/);
  });

  it.each([1999, 2026.5, 2101])('rejects invalid year %s', async (year) => {
    expectFailure(await t.admin.post('/api/semesters').send({ term: 'Fall', year }), 400, /year/);
  });
});

describe('PATCH /api/semesters/:id/activate', () => {
  it('switches to the second semester and leaves only that one active', async () => {
    const first = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2026 });
    const second = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2026 });
    expectSuccess(await t.admin.patch(`/api/semesters/${first}/activate`));
    expectSuccess(await t.admin.patch(`/api/semesters/${second}/activate`));

    const active = await t.db.getRepository(SemesterEntity).findBy({ is_active: true });
    expect(active.map((semester) => semester.id)).toEqual([second]);
  });

  it('keeps exactly one active semester when two requests arrive together', async () => {
    const first = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2026 });
    const second = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2026 });
    const responses = await Promise.all([
      t.admin.patch(`/api/semesters/${first}/activate`),
      t.admin.patch(`/api/semesters/${second}/activate`),
    ]);
    for (const res of responses) expectSuccess(res);
    expect(await t.db.getRepository(SemesterEntity).countBy({ is_active: true })).toBe(1);
  });

  it('rejects archived semesters without changing the active semester', async () => {
    const current = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2026, is_active: true });
    const old = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2026, is_archived: true });
    expectFailure(await t.admin.patch(`/api/semesters/${old}/activate`), 409, 'Archived semesters cannot be activated');
    const active = await t.db.getRepository(SemesterEntity).findBy({ is_active: true });
    expect(active.map((semester) => semester.id)).toEqual([current]);
  });

  it.each(invalidIds)('rejects $kind ids with 404', async ({ id }) => {
    expectFailure(await t.admin.patch(`/api/semesters/${id}/activate`), 404, 'Semester not found');
  });
});

describe('PATCH /api/semesters/:id/archive', () => {
  it('archives an inactive semester and allows a repeated request', async () => {
    const id = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2026 });
    expectSuccess(await t.admin.patch(`/api/semesters/${id}/archive`));
    expectSuccess(await t.admin.patch(`/api/semesters/${id}/archive`));
    const semester = await t.db.getRepository(SemesterEntity).findOneByOrFail({ id });
    expect(semester.is_archived).toBe(true);
  });

  it('keeps the active semester unarchived', async () => {
    const id = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2026, is_active: true });
    expectFailure(await t.admin.patch(`/api/semesters/${id}/archive`), 409, 'Activate another semester first');
    const semester = await t.db.getRepository(SemesterEntity).findOneByOrFail({ id });
    expect(semester).toMatchObject({ is_active: true, is_archived: false });
  });

  it.each(invalidIds)('rejects $kind ids with 404', async ({ id }) => {
    expectFailure(await t.admin.patch(`/api/semesters/${id}/archive`), 404, 'Semester not found');
  });
});
