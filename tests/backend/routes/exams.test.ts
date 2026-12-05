import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { expectFailure, expectSuccess, insertStudent, useTestApp } from '../helpers';

const t = useTestApp();

const sampleQuestions = [
  { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
];

// The per-roll limiter (5/min per roll_number) lives for the whole file, so every
// test that submits uses its own roll number. Requests with no roll_number share one
// ip-keyed bucket, so at most 5 of those are sent in this file.
let rollCounter = 0;
const nextRoll = () => `roll-${++rollCounter}`;

async function createExam(questions: unknown = sampleQuestions, title = 'Quiz 1') {
  return expectSuccess(await t.admin.post('/api/exams').send({ title, questions }), 201) as {
    id: number;
    title: string;
    share_token: string;
  };
}

const submit = (token: string, body: unknown) => request(t.app).post(`/api/exams/${token}/submit`).send(body as object);

describe('exams auth', () => {
  it('admin exam endpoints require admin', async () => {
    const exam = await createExam();
    const calls = [
      request(t.app).post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions }),
      request(t.app).get('/api/exams'),
      request(t.app).get(`/api/exams/${exam.id}/submissions`),
    ];
    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('POST /api/exams', () => {
  it('creates an exam and returns a share token', async () => {
    const data = expectSuccess(await t.admin.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions }), 201);
    expect(data).toMatchObject({ title: 'Quiz 1' });
    expect(typeof data.id).toBe('number');
    expect(data.share_token).toMatch(/^[A-Za-z0-9_-]{16}$/);
    const stored = await t.db('exams').where({ id: data.id }).first();
    expect(JSON.parse(stored.questions)).toEqual(sampleQuestions);
  });

  describe('rejects invalid questions with 400', () => {
    const bad = async (questions: unknown, message: RegExp | string) => {
      expectFailure(await t.admin.post('/api/exams').send({ title: 'Bad Quiz', questions }), 400, message);
      expect(await t.db('exams').count({ n: '*' })).toEqual([{ n: 0 }]);
    };

    it('an empty array', () => bad([], 'questions must be a non-empty array'));
    it('a non-array', () => bad('nope', 'questions must be a non-empty array'));
    it('a question missing options', () => bad([{ question: 'Q1', answer: 0, marks: 2 }], /options/));
    it('fewer than 2 options', () => bad([{ question: 'Q1', options: ['A'], answer: 0, marks: 2 }], /options/));
    it('non-string options', () => bad([{ question: 'Q1', options: ['A', 2], answer: 0, marks: 2 }], /options/));
    it('an out-of-range answer index', () => bad([{ question: 'Q1', options: ['A', 'B'], answer: 5, marks: 2 }], /answer/));
    it('a negative answer index', () => bad([{ question: 'Q1', options: ['A', 'B'], answer: -1, marks: 2 }], /answer/));
    it('a fractional answer index', () => bad([{ question: 'Q1', options: ['A', 'B'], answer: 0.5, marks: 2 }], /answer/));
    it('a missing answer', () => bad([{ question: 'Q1', options: ['A', 'B'], marks: 2 }], /answer/));
    it('non-positive marks', () => bad([{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 0 }], /marks/));
    it('missing marks', () => bad([{ question: 'Q1', options: ['A', 'B'], answer: 0 }], /marks/));
    it('numeric strings for numbers (no coercion)', () =>
      bad([{ question: 'Q1', options: ['A', 'B'], answer: '0', marks: '2' }], /answer/));
    it('a blank question text', () => bad([{ question: '   ', options: ['A', 'B'], answer: 0, marks: 2 }], /question/));
    it('a missing question text', () => bad([{ options: ['A', 'B'], answer: 0, marks: 2 }], /question/));
    it('a non-object question', () => bad(['Q1'], /question|must be of type object/));
  });

  it('rejects a missing title or missing questions', async () => {
    expectFailure(await t.admin.post('/api/exams').send({ questions: sampleQuestions }), 400, 'title is required');
    expectFailure(await t.admin.post('/api/exams').send({ title: '', questions: sampleQuestions }), 400, 'title is required');
    expectFailure(await t.admin.post('/api/exams').send({ title: 'Quiz' }), 400, 'questions must be a non-empty array');
    expectFailure(await t.admin.post('/api/exams'), 400);
  });

  it('keeps extra question fields and does not trim stored text', async () => {
    const q = [{ question: ' Q1 ', options: ['A', ''], answer: 1, marks: 1.5, note: 'extra' }];
    const exam = await createExam(q);
    const stored = await t.db('exams').where({ id: exam.id }).first();
    expect(JSON.parse(stored.questions)).toEqual(q);
  });
});

describe('GET /api/exams', () => {
  it('lists exams with submission counts, newest first', async () => {
    await insertStudent(t.db, nextRoll());
    await t.db('exams').insert({ title: 'Old', questions: '[]', share_token: 't-old', created_at: '2020-01-01 00:00:00' });
    await t.db('exams').insert({ title: 'New', questions: '[]', share_token: 't-new', created_at: '2024-01-01 00:00:00' });
    const old = await t.db('exams').where({ share_token: 't-old' }).first();
    const student = await t.db('students').first();
    await t.db('exam_submissions').insert({ exam_id: old.id, student_id: student.id, answers: '[]', score: 0 });

    const data = expectSuccess(await t.admin.get('/api/exams'));
    expect(data.map((e: { title: string }) => e.title)).toEqual(['New', 'Old']);
    expect(data.map((e: { submission_count: number }) => e.submission_count)).toEqual([0, 1]);
    expect(data[0]).toMatchObject({ share_token: 't-new' });
    expect(data[0].questions).toBeUndefined();
  });

  it('returns an empty list with no exams', async () => {
    expect(expectSuccess(await t.admin.get('/api/exams'))).toEqual([]);
  });
});

describe('GET /api/exams/:id/submissions', () => {
  it('lists graded submissions ordered by roll number', async () => {
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1, 'A1', 'First');
    await insertStudent(t.db, r2, 'A1', 'Second');
    const exam = await createExam();
    await submit(exam.share_token, { roll_number: r2, answers: [0, 2] });
    await submit(exam.share_token, { roll_number: r1, answers: [1, 1] });

    const data = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/submissions`));
    expect(data).toHaveLength(2);
    expect(data.map((r: { roll_number: string }) => r.roll_number)).toEqual([r1, r2].sort());
    const second = data.find((r: { roll_number: string }) => r.roll_number === r2);
    expect(second).toMatchObject({ name: 'Second', score: 5 });
    expect(typeof second.submitted_at).toBe('string');
  });

  it('returns an empty list for an exam with no submissions', async () => {
    const exam = await createExam();
    expect(expectSuccess(await t.admin.get(`/api/exams/${exam.id}/submissions`))).toEqual([]);
  });

  it('returns 404 for an unknown exam', async () => {
    expectFailure(await t.admin.get('/api/exams/999/submissions'), 404, 'Exam not found');
  });
});

describe('GET /api/exams/:token (public)', () => {
  it('returns questions without the answer key', async () => {
    const exam = await createExam();
    const data = expectSuccess(await request(t.app).get(`/api/exams/${exam.share_token}`));
    expect(data.title).toBe('Quiz 1');
    expect(data.questions).toEqual([
      { question: 'Q1', options: ['A', 'B'], marks: 2 },
      { question: 'Q2', options: ['A', 'B', 'C'], marks: 3 },
    ]);
    expect(JSON.stringify(data)).not.toContain('answer');
  });

  it('returns 404 for an unknown token', async () => {
    expectFailure(await request(t.app).get('/api/exams/nope'), 404, 'Exam not found');
  });
});

describe('POST /api/exams/:token/submit (public)', () => {
  it('grades correctly and stores the submission', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = await createExam();
    const data = expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: [0, 2] }));
    expect(data).toEqual({ score: 5, max_score: 5 });
    const stored = await t.db('exam_submissions').first();
    expect(stored).toMatchObject({ exam_id: exam.id, score: 5, answers: '[0,2]' });
  });

  it('gives partial credit and accepts null for an unanswered question', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = await createExam();
    const data = expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: [0, null] }));
    expect(data).toEqual({ score: 2, max_score: 5 });
  });

  it('accepts a submission with no answers and scores zero', async () => {
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1);
    await insertStudent(t.db, r2);
    const exam = await createExam();
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r1 }))).toEqual({ score: 0, max_score: 5 });
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r2, answers: null }))).toEqual({ score: 0, max_score: 5 });
    expect(await t.db('exam_submissions').pluck('answers')).toEqual(['[]', '[]']);
  });

  it('accepts a numeric roll_number', async () => {
    await insertStudent(t.db, '777001');
    const exam = await createExam();
    expectSuccess(await submit(exam.share_token, { roll_number: 777001, answers: [0, 2] }));
  });

  it('rejects a second submission from the same student', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = await createExam();
    await submit(exam.share_token, { roll_number: roll, answers: [0, 2] });
    const second = await submit(exam.share_token, { roll_number: roll, answers: [1, 1] });
    expectFailure(second, 409, "You've already submitted this exam");
  });

  it('returns 409 (not a generic error) when a submission row already exists', async () => {
    const roll = nextRoll();
    const studentId = await insertStudent(t.db, roll);
    const exam = await createExam();

    // A row landing in exam_submissions behind the route's back: the route must answer 409,
    // never a 500 from the UNIQUE (exam_id, student_id) constraint.
    await t.db('exam_submissions').insert({ exam_id: exam.id, student_id: studentId, answers: '[0,2]', score: 5 });

    const res = await submit(exam.share_token, { roll_number: roll, answers: [0, 2] });
    expectFailure(res, 409, "You've already submitted this exam");
  });

  it('returns 404 for an unknown exam token or unknown roll number', async () => {
    const exam = await createExam();
    expectFailure(await submit('nope', { roll_number: nextRoll(), answers: [] }), 404, 'Exam not found');
    expectFailure(await submit(exam.share_token, { roll_number: nextRoll(), answers: [] }), 404, 'Roll number not found');
  });

  it('rejects a missing roll_number or malformed answers with 400', async () => {
    const exam = await createExam();
    // These two have no roll_number, so they share the ip-keyed bucket (5/min).
    expectFailure(await submit(exam.share_token, { answers: [0, 2] }), 400, 'roll_number is required');
    expectFailure(await submit(exam.share_token, { roll_number: '', answers: [] }), 400, 'roll_number is required');

    const roll = nextRoll();
    await insertStudent(t.db, roll);
    expectFailure(await submit(exam.share_token, { roll_number: roll, answers: 'abc' }), 400);
    expectFailure(await submit(exam.share_token, { roll_number: roll, answers: [0.5] }), 400);
    expect(await t.db('exam_submissions').count({ n: '*' })).toEqual([{ n: 0 }]);
  });

  it('accepts numeric-string answers (Joi coerces them) but they never score', async () => {
    // Behavior note: bodySchema converts '0' to 0 only while validating; grading uses the raw body,
    // so strict comparison gives zero credit. Not a security issue, but exams/create uses convert: false.
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = await createExam();
    expect(expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: ['0', '2'] }))).toEqual({
      score: 0,
      max_score: 5,
    });
  });

  it('allows a normal single submission and throttles repeated attempts from the same roll_number', async () => {
    // Fresh roll number: the per-roll limiter is module-scoped, so reusing a roll
    // from another test would see requests left over from it.
    const roll = nextRoll();
    await insertStudent(t.db, roll, 'A1', 'Throttle Test');
    const exam = await createExam();

    // A single real submission from a student's own roll number is unaffected by the per-roll limiter.
    expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: [0, 2] }));

    // Repeated hits with the same roll_number (a client probing/enumerating) eventually get 429 from
    // the identity-scoped limiter even though each is well within the per-IP 200/min budget.
    // Later attempts 409 (already submitted) but still count, since the limiter runs before the handler.
    let last;
    for (let i = 0; i < 10; i++) last = await submit(exam.share_token, { roll_number: roll, answers: [0, 2] });
    expectFailure(last!, 429, 'Too many requests, please try again shortly');
  });
});
