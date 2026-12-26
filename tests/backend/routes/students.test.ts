import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { SECTIONS } from 'portal-shared';
import { expectFailure, expectSuccess, insertStudent, useTestApp, insertRow, activeSemesterId } from '../helpers';
import {
  AttendanceEntity,
  EnrollmentEntity,
  ExamEntity,
  ExamSubmissionEntity,
  SectionEntity,
  SemesterEntity,
  SessionEntity,
  StudentEntity,
} from '../../../backend/src/schemas';

const t = useTestApp();

describe('students auth', () => {
  it('every students endpoint requires admin', async () => {
    const calls = [
      request(t.app).get('/api/students'),
      request(t.app).post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }),
      request(t.app).post('/api/students/bulk').send({ students: [] }),
      request(t.app).put('/api/students/1').send({ roll_number: '1', name: 'A' }),
      request(t.app).delete('/api/students/1'),
      request(t.app).post('/api/enrollments').send({ roll_number: '1', section: 'A1' }), // new route
    ];
    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('GET /api/students', () => {
  it('lists all students ordered by section then roll number', async () => {
    await insertStudent(t.db, '2', 'B1');
    await insertStudent(t.db, '3', 'A1');
    await insertStudent(t.db, '1', 'A1');
    const data = expectSuccess(await t.admin.get('/api/students'));
    expect(data.map((s: { roll_number: string }) => s.roll_number)).toEqual(['1', '3', '2']);
  });

  it('filters by section and returns an empty list for an unknown one', async () => {
    await insertStudent(t.db, '1', 'A1');
    await insertStudent(t.db, '2', 'B1');
    expect(expectSuccess(await t.admin.get('/api/students?section=B1'))).toHaveLength(1);
    expect(expectSuccess(await t.admin.get('/api/students?section=Z9'))).toEqual([]);
  });

  // new: a student with no enrollment this semester doesn't show up at all,
  // and only shows up when you explicitly ask for the semester they're in
  it('only lists students with an enrollment in the requested semester', async () => {
    const otherSemesterId = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2027 });
    const otherSectionId = await insertRow(t.db, SectionEntity, { semester_id: otherSemesterId, name: 'A1' });
    const studentId = await insertRow(t.db, StudentEntity, { roll_number: '50', name: 'Elsewhere', section: 'A1' });
    await insertRow(t.db, EnrollmentEntity, { student_id: studentId, semester_id: otherSemesterId, section_id: otherSectionId });

    expect(expectSuccess(await t.admin.get('/api/students'))).toEqual([]);
    const data = expectSuccess(await t.admin.get(`/api/students?semester_id=${otherSemesterId}`));
    expect(data.map((s: { roll_number: string }) => s.roll_number)).toEqual(['50']);
  });
});

describe('POST /api/students', () => {
  it('adds a student, GET ?section filters it', async () => {
    const created = expectSuccess(
      await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'A1' }),
      201,
    );
    expect(created).toMatchObject({ roll_number: '21', name: 'Alice', section: 'A1', email: null });
    expect(typeof created.id).toBe('number');

    const list = expectSuccess(await t.admin.get('/api/students?section=A1'));
    expect(list).toHaveLength(1);
    expect(list[0].roll_number).toBe('21');
  });

  it('stores a numeric roll_number as a string', async () => {
    const created = expectSuccess(await t.admin.post('/api/students').send({ roll_number: 21, name: 'A', section: 'A1' }), 201);
    expect(created.roll_number).toBe('21');
  });

  it('rejects duplicate roll numbers with 409', async () => {
    await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'A1' });
    const dup = await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice Two', section: 'A1' });
    expectFailure(dup, 409, 'Roll number 21 already exists');
  });

  // message changed: section validity is now checked against the sections table, not a fixed enum
  it('rejects a section that does not exist for the active semester', async () => {
    const res = await t.admin.post('/api/students').send({ roll_number: '21', name: 'Alice', section: 'Z9' });
    expectFailure(res, 400, 'Section Z9 does not exist for this semester');
  });

  it('accepts every known section', async () => {
    for (const [i, section] of SECTIONS.entries()) {
      const res = await t.admin.post('/api/students').send({ roll_number: `s${i}`, name: 'A', section });
      expect(res.status).toBe(201);
    }
  });

  it('rejects missing fields', async () => {
    expectFailure(await t.admin.post('/api/students').send({ name: 'A', section: 'A1' }), 400, 'roll_number is required');
    expectFailure(await t.admin.post('/api/students').send({ roll_number: '1', section: 'A1' }), 400, /name/);
    expectFailure(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A' }), 400, 'section is required');
    expectFailure(await t.admin.post('/api/students').send({}), 400);
    expectFailure(await t.admin.post('/api/students'), 400);
  });

  it('stores an optional email, trims it, and rejects a malformed one', async () => {
    const ok = expectSuccess(
      await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', email: ' a@x.com ', section: 'A1' }),
      201,
    );
    expect(ok.email).toBe('a@x.com');
    expectSuccess(await t.admin.post('/api/students').send({ roll_number: '2', name: 'B', section: 'A1' }), 201);
    expectSuccess(await t.admin.post('/api/students').send({ roll_number: '4', name: 'D', email: '', section: 'A1' }), 201);
    expectFailure(
      await t.admin.post('/api/students').send({ roll_number: '3', name: 'C', email: 'nope', section: 'A1' }),
      400,
      'email is not valid',
    );

    const list = expectSuccess(await t.admin.get('/api/students?section=A1'));
    expect(list.map((s: { email: string | null }) => s.email)).toEqual(['a@x.com', null, null]);
  });

  // new: creating a student also creates a real enrollment row, not just the legacy column
  it('creates an enrollment row alongside the student', async () => {
    const created = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);
    const semesterId = await activeSemesterId(t.db);
    const enrollment = await t.db.getRepository(EnrollmentEntity).findOneBy({ student_id: created.id, semester_id: semesterId });
    expect(enrollment).not.toBeNull();
  });
});

describe('POST /api/students/bulk', () => {
  it('imports a list and skips duplicates', async () => {
    const students = [
      { roll_number: '1', name: 'A', section: 'B1' },
      { roll_number: 2, name: 'B', section: 'B1', email: 'b@x.com' },
    ];
    const first = expectSuccess(await t.admin.post('/api/students/bulk').send({ students }), 201);
    expect(first).toEqual({ inserted: 2, skipped: 0 });

    const second = expectSuccess(await t.admin.post('/api/students/bulk').send({ students }), 201);
    expect(second).toEqual({ inserted: 0, skipped: 2 });

    const list = expectSuccess(await t.admin.get('/api/students?section=B1'));
    expect(list.map((s: { roll_number: string }) => s.roll_number)).toEqual(['1', '2']);
    expect(list[1].email).toBe('b@x.com');
  });

  it('skips only the rows that already exist', async () => {
    await insertStudent(t.db, '1', 'A1');
    const res = await t.admin.post('/api/students/bulk').send({
      students: [
        { roll_number: '1', name: 'A', section: 'A1' },
        { roll_number: '2', name: 'B', section: 'A1' },
      ],
    });
    expect(expectSuccess(res, 201)).toEqual({ inserted: 1, skipped: 1 });
  });

  it('rejects an empty or missing students array', async () => {
    expectFailure(await t.admin.post('/api/students/bulk').send({ students: [] }), 400, 'students must be a non-empty array');
    expectFailure(await t.admin.post('/api/students/bulk').send({ students: 'x' }), 400, 'students must be a non-empty array');
    expectFailure(await t.admin.post('/api/students/bulk').send({}), 400);
  });

  // message changed, same reason as the single-create test above
  it('is all-or-nothing: one invalid row rejects the whole request', async () => {
    const res = await t.admin.post('/api/students/bulk').send({
      students: [
        { roll_number: '1', name: 'A', section: 'A1' },
        { roll_number: '2', name: 'B', section: 'Z9' },
      ],
    });
    expectFailure(res, 400, 'Section Z9 does not exist for this semester');
    expect(await t.db.getRepository(StudentEntity).count()).toBe(0);
  });

  it('rejects a malformed email in a row', async () => {
    const res = await t.admin.post('/api/students/bulk').send({
      students: [{ roll_number: '1', name: 'A', section: 'A1', email: 'nope' }],
    });
    expectFailure(res, 400, 'email is not valid');
  });

  // new: every genuinely new row gets an enrollment; a skipped duplicate does not
  it('creates enrollments only for newly inserted rows, not skipped duplicates', async () => {
    const existingId = await insertStudent(t.db, '1', 'A1');
    await t.admin.post('/api/students/bulk').send({
      students: [
        { roll_number: '1', name: 'Duplicate', section: 'A1' },
        { roll_number: '2', name: 'New', section: 'A1' },
      ],
    });
    const semesterId = await activeSemesterId(t.db);
    const enrollments = await t.db.getRepository(EnrollmentEntity).find();
    const newStudent = await t.db.getRepository(StudentEntity).findOneBy({ roll_number: '2' });

    expect(enrollments.filter((e) => e.student_id === existingId)).toHaveLength(1); // unchanged, not doubled
    expect(enrollments.some((e) => e.student_id === newStudent!.id && e.semester_id === semesterId)).toBe(true);
  });
});

describe('PUT /api/students/:id', () => {
  it('edits a student, keeping the section unless one is sent', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);

    const ok = expectSuccess(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '10', name: 'A2', email: 'a@x.com' }));
    expect(ok).toMatchObject({ roll_number: '10', name: 'A2', email: 'a@x.com', section: 'A1' });

    const moved = expectSuccess(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '10', name: 'A2', section: 'B1' }));
    expect(moved.section).toBe('B1');
    // email is part of the full replacement, so omitting it clears it
    expect(moved.email).toBeNull();
  });

  // message changed, same reason as above
  it('rejects a section that does not exist, a bad email and missing fields with 400', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1', name: 'A', section: 'Z9' }), 400, 'Section Z9 does not exist for this semester');
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1', name: 'A', email: 'nope' }), 400, 'email is not valid');
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ name: 'A' }), 400, 'roll_number is required');
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1' }), 400, /name/);
  });

  it('returns 409 for a duplicate roll number', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);
    await t.admin.post('/api/students').send({ roll_number: '2', name: 'B', section: 'A1' });
    expectFailure(await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '2', name: 'A2' }), 409, 'Roll number 2 already exists');
  });

  it('returns 404 for an unknown id', async () => {
    expectFailure(await t.admin.put('/api/students/999').send({ roll_number: '5', name: 'X' }), 404, 'Student not found');
  });

  // new: moving an already-enrolled student updates the same enrollment row, doesn't duplicate it
  it('moving a student to a new section updates the same enrollment row', async () => {
    const a = expectSuccess(await t.admin.post('/api/students').send({ roll_number: '1', name: 'A', section: 'A1' }), 201);
    await t.admin.put(`/api/students/${a.id}`).send({ roll_number: '1', name: 'A', section: 'B1' });
    const semesterId = await activeSemesterId(t.db);
    const rows = await t.db.getRepository(EnrollmentEntity).find({ where: { student_id: a.id, semester_id: semesterId } });
    expect(rows).toHaveLength(1);
  });

  // new: a student who was never enrolled (e.g. created outside the API) gets one created on first edit
  it('creates an enrollment for a student who did not have one yet', async () => {
    const id = await insertRow(t.db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' }); // no enrollment, bypassing insertStudent helper on purpose
    await t.admin.put(`/api/students/${id}`).send({ roll_number: '1', name: 'A', section: 'A1' });
    const semesterId = await activeSemesterId(t.db);
    const enrollment = await t.db.getRepository(EnrollmentEntity).findOneBy({ student_id: id, semester_id: semesterId });
    expect(enrollment).not.toBeNull();
  });
});

describe('non-numeric student ids', () => {
  it('answer 404 for PUT and DELETE', async () => {
    expectFailure(await t.admin.put('/api/students/abc').send({ roll_number: '1', name: 'A' }), 404, 'Student not found');
    // message changed: delete now reports "not found in this semester", since it only ever removes an enrollment
    expectFailure(await t.admin.delete('/api/students/abc'), 404, 'Student not found in this semester');
  });
});

// Rewritten entirely: DELETE used to destroy the student, their attendance, and their exam
// submissions. It now only removes their enrollment for the given semester — the person,
// their attendance, and their exam history all stay, since they may be enrolled elsewhere.
describe('DELETE /api/students/:id', () => {
  it('removes only the enrollment; student, attendance, and submissions are kept', async () => {
    const id = await insertStudent(t.db, '1', 'A1');
    const sessionId = await insertRow(t.db, SessionEntity, { section: 'A1', max_marks: 10 });
    await insertRow(t.db, AttendanceEntity, { session_id: sessionId, student_id: id });
    const examId = await insertRow(t.db, ExamEntity, { title: 't', questions: '[]', share_token: 'tok' });
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: examId, student_id: id, answers: '[]', score: 0 });

    expect(expectSuccess(await t.admin.delete(`/api/students/${id}`))).toEqual({ deleted: true });

    expect(await t.db.getRepository(StudentEntity).count()).toBe(1);
    expect(await t.db.getRepository(AttendanceEntity).count()).toBe(1);
    expect(await t.db.getRepository(ExamSubmissionEntity).count()).toBe(1);

    const semesterId = await activeSemesterId(t.db);
    const enrollment = await t.db.getRepository(EnrollmentEntity).findOneBy({ student_id: id, semester_id: semesterId });
    expect(enrollment).toBeNull();

    // already unenrolled; deleting again has nothing to remove
    expectFailure(await t.admin.delete(`/api/students/${id}`), 404, 'Student not found in this semester');
  });

  it('leaves other students\' enrollments untouched', async () => {
    const a = await insertStudent(t.db, '1');
    const b = await insertStudent(t.db, '2');
    await t.admin.delete(`/api/students/${a}`);

    const semesterId = await activeSemesterId(t.db);
    expect(await t.db.getRepository(EnrollmentEntity).findOneBy({ student_id: a, semester_id: semesterId })).toBeNull();
    expect(await t.db.getRepository(EnrollmentEntity).findOneBy({ student_id: b, semester_id: semesterId })).not.toBeNull();
    // both student rows still exist either way
    expect(await t.db.getRepository(StudentEntity).count()).toBe(2);
  });
});

// new: the enroll route didn't exist before TERM-05
describe('POST /api/enrollments', () => {
  it('enrolls an existing, currently-unenrolled student', async () => {
    const id = await insertRow(t.db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' }); // no enrollment
    const created = expectSuccess(await t.admin.post('/api/enrollments').send({ roll_number: '1', section: 'B1' }), 201);
    expect(created).toMatchObject({ roll_number: '1', name: 'A', section: 'B1' });

    const semesterId = await activeSemesterId(t.db);
    const enrollment = await t.db.getRepository(EnrollmentEntity).findOneBy({ student_id: id, semester_id: semesterId });
    expect(enrollment).not.toBeNull();
  });

  it('rejects enrolling the same student twice in the same semester', async () => {
    await insertStudent(t.db, '1', 'A1'); // already enrolled
    const res = await t.admin.post('/api/enrollments').send({ roll_number: '1', section: 'A1' });
    expectFailure(res, 409, 'Student is already enrolled in this semester');
  });

  it('returns 404 for an unknown roll number', async () => {
    const res = await t.admin.post('/api/enrollments').send({ roll_number: '999', section: 'A1' });
    expectFailure(res, 404, 'Student with roll number 999 not found');
  });

  it('rejects a section that does not exist for the semester', async () => {
    await insertRow(t.db, StudentEntity, { roll_number: '1', name: 'A', section: 'A1' });
    const res = await t.admin.post('/api/enrollments').send({ roll_number: '1', section: 'Z9' });
    expectFailure(res, 400, 'Section Z9 does not exist for this semester');
  });
});