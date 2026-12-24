import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { activeSemesterId, expectFailure, expectSuccess, insertRow, insertStudent, useTestApp } from '../helpers';
import { LabEntity, MaterialEntity, SemesterEntity } from '../../../backend/src/schemas';

const t = useTestApp();

async function studentAgent(roll?: string) {
  if (roll) await insertStudent(t.db, roll, 'A1', 'Content Student');
  const agent = request.agent(t.app);
  const res = await agent.post('/api/test/login-as-student').send(roll ? { roll_number: roll } : {});
  expect(res.status).toBe(200);
  return agent;
}

async function seedLab(semesterId?: number, number = 1, title = `Lab ${number}`) {
  return insertRow(t.db, LabEntity, {
    semester_id: semesterId ?? await activeSemesterId(t.db),
    phase: 'Phase 1: Development Foundations',
    number,
    title,
    topics: '- Git basics',
    week: null,
  });
}

async function seedMaterial(labId: number | null, position = 0, title = `Material ${position}`) {
  return insertRow(t.db, MaterialEntity, {
    lab_id: labId,
    category: 'Slides',
    title,
    url: `https://example.com/${position}`,
    position,
  });
}

describe('auth guards for content routes', () => {
  it.each([
    ['get', '/api/labs'],
    ['get', '/api/materials'],
  ] as const)('rejects unauthenticated %s %s with 401', async (method, path) => {
    expectFailure(await request(t.app)[method](path), 401, 'Not authenticated');
  });

  it.each([
    ['put', '/api/labs/1', { title: 'X', week: 1, topics: '' }],
    ['post', '/api/materials', { lab_id: null, category: 'Docs', title: 'X', url: 'https://example.com' }],
    ['put', '/api/materials/1', { category: 'Docs', title: 'X', url: 'https://example.com' }],
    ['delete', '/api/materials/1', undefined],
    ['put', '/api/materials/order', { lab_id: null, material_ids: [] }],
  ] as const)('rejects anonymous and student on %s %s with 401', async (method, path, body) => {
    expectFailure(await request(t.app)[method](path).send(body), 401, 'Not authenticated');
    const student = await studentAgent('6001');
    expectFailure(await student[method](path).send(body), 401, 'Not authenticated');
  });
});

describe('GET /api/labs & GET /api/materials', () => {
  it('returns active semester labs ordered by number with materials ordered by position for admin and students', async () => {
    const semId = await activeSemesterId(t.db);
    const otherSemId = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2099, is_active: false });
    const lab2 = await seedLab(semId, 2, 'Second Lab');
    const lab1 = await seedLab(semId, 1, 'First Lab');
    await seedLab(otherSemId, 1, 'Other Semester Lab');

    await seedMaterial(lab1, 1, 'Second Mat');
    await seedMaterial(lab1, 0, 'First Mat');
    await seedMaterial(null, 1, 'Guide B');
    await seedMaterial(null, 0, 'Guide A');

    for (const caller of [t.admin, await studentAgent('6002'), await studentAgent()]) {
      const labs = expectSuccess(await caller.get('/api/labs'));
      expect(labs.map((l: { id: number; number: number }) => [l.id, l.number])).toEqual([[lab1, 1], [lab2, 2]]);
      expect(labs[0].materials.map((m: { title: string }) => m.title)).toEqual(['First Mat', 'Second Mat']);
      expect(labs[1].materials).toEqual([]);

      const general = expectSuccess(await caller.get('/api/materials'));
      expect(general.map((m: { title: string }) => m.title)).toEqual(['Guide A', 'Guide B']);
    }
  });

  it('filters labs by ?semester_id= and rejects invalid semester_id', async () => {
    const otherSemId = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2098, is_active: false });
    await seedLab(undefined, 1, 'Active Lab');
    const otherLab = await seedLab(otherSemId, 1, 'Past Lab');

    const data = expectSuccess(await t.admin.get(`/api/labs?semester_id=${otherSemId}`));
    expect(data.map((l: { id: number }) => l.id)).toEqual([otherLab]);
    expectFailure(await t.admin.get('/api/labs?semester_id=abc'), 400);
    expectFailure(await t.admin.get('/api/labs?semester_id=0'), 400);
  });
});

describe('PUT /api/labs/:id', () => {
  it('updates title, week (1-52 or null), and topics (empty allowed), and rejects invalid inputs / 404', async () => {
    const labId = await seedLab();
    expect(expectSuccess(await t.admin.put(`/api/labs/${labId}`).send({ title: 'Git Workflow', week: 4, topics: '- PRs' })))
      .toMatchObject({ id: labId, title: 'Git Workflow', week: 4, topics: '- PRs' });
    expect(expectSuccess(await t.admin.put(`/api/labs/${labId}`).send({ title: 'Reset', week: null, topics: '' })))
      .toMatchObject({ id: labId, title: 'Reset', week: null, topics: '' });

    for (const bad of [{ title: ' ', week: 1, topics: '' }, { title: 'X', week: 0, topics: '' }, { title: 'X', week: 53, topics: '' }, { title: 'X', week: 1 }]) {
      expectFailure(await t.admin.put(`/api/labs/${labId}`).send(bad), 400);
    }
    expectFailure(await t.admin.put('/api/labs/99999').send({ title: 'X', week: 1, topics: '' }), 404, 'Lab not found');
    expectFailure(await t.admin.put('/api/labs/abc').send({ title: 'X', week: 1, topics: '' }), 404, 'Lab not found');
  });
});

describe('materials CRUD and reorder', () => {
  it('creates materials per group with incrementing position and rejects non-https URLs or unknown lab_id', async () => {
    const lab1 = await seedLab(undefined, 1);
    const lab2 = await seedLab(undefined, 2);

    const m1 = expectSuccess(await t.admin.post('/api/materials').send({ lab_id: lab1, category: 'Slides', title: 'D1', url: 'https://example.com/1' }), 201);
    const m2 = expectSuccess(await t.admin.post('/api/materials').send({ lab_id: lab1, category: 'Video', title: 'V1', url: 'https://example.com/2' }), 201);
    const m3 = expectSuccess(await t.admin.post('/api/materials').send({ lab_id: lab2, category: 'Slides', title: 'D2', url: 'https://example.com/3' }), 201);
    const g1 = expectSuccess(await t.admin.post('/api/materials').send({ lab_id: null, category: 'Docs', title: 'G1', url: 'https://example.com/g1' }), 201);
    expect([m1.position, m2.position, m3.position, g1.position]).toEqual([0, 1, 0, 0]);

    for (const url of ['http://example.com', 'javascript:alert(1)', 'not-a-url', '']) {
      expectFailure(await t.admin.post('/api/materials').send({ lab_id: lab1, category: 'Docs', title: 'Bad', url }), 400);
    }
    expectFailure(await t.admin.post('/api/materials').send({ lab_id: 99999, category: 'Docs', title: 'X', url: 'https://example.com' }), 400);
  });

  it('updates and deletes materials with 400/404 handling', async () => {
    const matId = await seedMaterial(null, 0);
    expect(expectSuccess(await t.admin.put(`/api/materials/${matId}`).send({ category: 'Guide', title: 'Updated', url: 'https://example.com/u' })))
      .toMatchObject({ id: matId, category: 'Guide', title: 'Updated', url: 'https://example.com/u' });

    expectFailure(await t.admin.put(`/api/materials/${matId}`).send({ category: 'Guide', title: 'Bad', url: 'http://example.com' }), 400);
    expectFailure(await t.admin.put(`/api/materials/${matId}`).send({ category: 'Guide', title: 'Bad', url: 'javascript:alert(1)' }), 400);
    expectFailure(await t.admin.put('/api/materials/99999').send({ category: 'Guide', title: 'X', url: 'https://example.com' }), 404, 'Material not found');

    expect(expectSuccess(await t.admin.delete(`/api/materials/${matId}`))).toEqual({ deleted: true });
    expectFailure(await t.admin.delete(`/api/materials/${matId}`), 404, 'Material not found');
  });

  it('reorders materials and rejects stale, duplicate, extra, or cross-group id sets', async () => {
    const labId = await seedLab();
    const l1 = await seedMaterial(labId, 0, 'L1');
    const l2 = await seedMaterial(labId, 1, 'L2');
    const g1 = await seedMaterial(null, 0, 'G1');
    const g2 = await seedMaterial(null, 1, 'G2');

    expectSuccess(await t.admin.put('/api/materials/order').send({ lab_id: labId, material_ids: [l2, l1] }));
    const labs = expectSuccess(await t.admin.get('/api/labs'));
    expect(labs[0].materials.map((m: { id: number; position: number }) => [m.id, m.position])).toEqual([[l2, 0], [l1, 1]]);

    expectSuccess(await t.admin.put('/api/materials/order').send({ lab_id: null, material_ids: [g2, g1] }));
    const general = expectSuccess(await t.admin.get('/api/materials'));
    expect(general.map((m: { id: number; position: number }) => [m.id, m.position])).toEqual([[g2, 0], [g1, 1]]);

    for (const bad of [
      { lab_id: labId, material_ids: [l1] },
      { lab_id: labId, material_ids: [l1, l1] },
      { lab_id: labId, material_ids: [l1, l2, 99999] },
      { lab_id: labId, material_ids: [l1, g1] },
      { lab_id: null, material_ids: [l1, g1] },
    ]) {
      expectFailure(await t.admin.put('/api/materials/order').send(bad), 400);
    }
  });
});
