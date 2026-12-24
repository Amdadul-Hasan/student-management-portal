import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { binary, expectFailure, expectSuccess, insertStudent, readXlsx, useTestApp, insertRow, activeSemesterId } from '../helpers';
import { ExamEntity, ExamSubmissionEntity, SemesterEntity, StudentEntity } from '../../../backend/src/schemas';

const t = useTestApp();

const sampleQuestions = [
  { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
];

// The per-roll limiter (5/min per roll_number) lives for the whole file, so every
// test that submits uses its own roll number. Requests with no roll_number share one
// ip-keyed bucket, so at most 5 of those are sent in this file.
const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
// open now, closes in an hour
const openWindow = () => ({ starts_at: minutesFromNow(-1), ends_at: minutesFromNow(60) });

let rollCounter = 0;
const nextRoll = () => `roll-${++rollCounter}`;

async function createExam(questions: unknown = sampleQuestions, title = 'Quiz 1') {
  return expectSuccess(await t.admin.post('/api/exams').send({ title, questions, ...openWindow() }), 201) as {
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
      request(t.app).get(`/api/exams/${exam.id}/export`),
      request(t.app).get(`/api/exams/${exam.id}/analysis`),
    ];
    for (const res of await Promise.all(calls)) expectFailure(res, 401, 'Not authenticated');
  });
});

describe('POST /api/exams', () => {
  it('creates an exam and returns a share token', async () => {
    const data = expectSuccess(await t.admin.post('/api/exams').send({ title: 'Quiz 1', questions: sampleQuestions, ...openWindow() }), 201);
    expect(data).toMatchObject({ title: 'Quiz 1' });
    expect(typeof data.id).toBe('number');
    expect(data.share_token).toBe('quiz-1');
    const stored = await t.db.getRepository(ExamEntity).findOneByOrFail({ id: data.id });
    expect(JSON.parse(stored.questions)).toEqual(sampleQuestions.map((q) => ({ type: 'single', ...q })));
  });

  it('builds a readable share token from the title, unique across exams', async () => {
    expect((await createExam(sampleQuestions, 'Lab Quiz #2: Docker!')).share_token).toBe('lab-quiz-2-docker');
    expect((await createExam(sampleQuestions, 'lab quiz 2 docker')).share_token).toBe('lab-quiz-2-docker-2');
    expect((await createExam(sampleQuestions, 'কুইজ')).share_token).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });

  describe('rejects invalid questions with 400', () => {
    const bad = async (questions: unknown, message: RegExp | string) => {
      expectFailure(await t.admin.post('/api/exams').send({ title: 'Bad Quiz', questions, ...openWindow() }), 400, message);
      expect(await t.db.getRepository(ExamEntity).count()).toBe(0);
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
    it('an invalid question type', () => bad([{ type: 'checkbox', question: 'Q1', options: ['A', 'B'], answers: [0], marks: 2 }], /type/));
    it('an empty question type', () => bad([{ type: '', question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 }], /type/));
    it('a non-string question type', () => bad([{ type: 123, question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 }], /type/));
    it('multiple answers must be non-empty unique valid indexes', () => {
      bad([{ type: 'multiple', question: 'Q1', options: ['A', 'B'], answers: [], marks: 2 }], /answers/);
      bad([{ type: 'multiple', question: 'Q1', options: ['A', 'B'], answers: [0, 0], marks: 2 }], /answers/);
      bad([{ type: 'multiple', question: 'Q1', options: ['A', 'B'], answers: [2], marks: 2 }], /answers/);
      bad([{ type: 'multiple', question: 'Q1', options: ['A', 'B'], answers: [0.5], marks: 2 }], /answers/);
    });
  });

  it('rejects a missing title or missing questions', async () => {
    expectFailure(await t.admin.post('/api/exams').send({ questions: sampleQuestions, ...openWindow() }), 400, 'title is required');
    expectFailure(await t.admin.post('/api/exams').send({ title: '', questions: sampleQuestions, ...openWindow() }), 400, 'title is required');
    expectFailure(await t.admin.post('/api/exams').send({ title: 'Quiz', ...openWindow() }), 400, 'questions must be a non-empty array');
    expectFailure(await t.admin.post('/api/exams'), 400);
  });

  it('keeps extra question fields and does not trim stored text', async () => {
    const q = [{ question: ' Q1 ', options: ['A', ''], answer: 1, marks: 1.5, note: 'extra' }];
    const exam = await createExam(q);
    const stored = await t.db.getRepository(ExamEntity).findOneByOrFail({ id: exam.id });
    expect(JSON.parse(stored.questions)).toEqual(q.map((item) => ({ type: 'single', ...item })));
  });

  it('accepts an explicit type: "single" and stores it', async () => {
    const typed = sampleQuestions.map((q) => ({ type: 'single', ...q }));
    const exam = await createExam(typed);
    const stored = await t.db.getRepository(ExamEntity).findOneByOrFail({ id: exam.id });
    expect(JSON.parse(stored.questions)).toEqual(typed);
  });

  it('creates a multiple-answer question and hides both answer fields publicly', async () => {
    const exam = await createExam([
      { type: 'multiple', question: 'Choose two', options: ['A', 'B', 'C'], answers: [0, 2], marks: 4 },
    ]);
    const stored = await t.db.getRepository(ExamEntity).findOneByOrFail({ id: exam.id });
    expect(JSON.parse(stored.questions)).toEqual([
      { type: 'multiple', question: 'Choose two', options: ['A', 'B', 'C'], answers: [0, 2], marks: 4 },
    ]);

    const publicData = expectSuccess(await request(t.app).get(`/api/exams/${exam.share_token}`));
    expect(publicData.questions).toEqual([
      { type: 'multiple', question: 'Choose two', options: ['A', 'B', 'C'], marks: 4 },
    ]);
    expect(JSON.stringify(publicData)).not.toContain('answers');
  });
});

describe('GET /api/exams', () => {
  it('lists exams with submission counts, newest first', async () => {
    await insertStudent(t.db, nextRoll());
    const semesterId = await activeSemesterId(t.db);
    await insertRow(t.db, ExamEntity, { title: 'Old', questions: '[]', share_token: 't-old', created_at: '2020-01-01 00:00:00', semester_id: semesterId });
    await insertRow(t.db, ExamEntity, { title: 'New', questions: '[]', share_token: 't-new', created_at: '2024-01-01 00:00:00', semester_id: semesterId });
    const old = await t.db.getRepository(ExamEntity).findOneByOrFail({ share_token: 't-old' });
    const student = await t.db.getRepository(StudentEntity).findOneByOrFail({});
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: old.id, student_id: student.id, answers: '[]', score: 0 });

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

describe('GET /api/exams semester filter', () => {
  const semesterId = async () => (await activeSemesterId(t.db));

  it('tags a new exam with the active semester', async () => {
    const exam = await createExam();
    const stored = await t.db.getRepository(ExamEntity).findOneByOrFail({ id: exam.id });
    expect(stored.semester_id).toBe(await semesterId());
  });

  it('returns only the requested semester', async () => {
    const active = await semesterId();
    const otherSemester = await insertRow(t.db, SemesterEntity, { term: 'Spring', year: 2025, is_active: false, is_archived: false });
    await insertRow(t.db, ExamEntity, { title: 'Active', questions: '[]', share_token: 't-active', semester_id: active });
    await insertRow(t.db, ExamEntity, { title: 'Other', questions: '[]', share_token: 't-other', semester_id: otherSemester });

    const activeList = expectSuccess(await t.admin.get(`/api/exams?semester_id=${active}`));
    expect(activeList.map((e: { title: string }) => e.title)).toEqual(['Active']);

    const otherList = expectSuccess(await t.admin.get(`/api/exams?semester_id=${otherSemester}`));
    expect(otherList.map((e: { title: string }) => e.title)).toEqual(['Other']);
  });

  it('defaults to the active semester', async () => {
    const active = await semesterId();
    const otherSemester = await insertRow(t.db, SemesterEntity, { term: 'Fall', year: 2024, is_active: false, is_archived: false });
    await insertRow(t.db, ExamEntity, { title: 'Active', questions: '[]', share_token: 't-active', semester_id: active });
    await insertRow(t.db, ExamEntity, { title: 'Other', questions: '[]', share_token: 't-other', semester_id: otherSemester });

    const data = expectSuccess(await t.admin.get('/api/exams'));
    expect(data.map((e: { title: string }) => e.title)).toEqual(['Active']);
  });

  it('rejects a bad semester_id with 400', async () => {
    await createExam();
    expectFailure(await t.admin.get('/api/exams?semester_id=abc'), 400);
    expectFailure(await t.admin.get('/api/exams?semester_id=0'), 400);
    expectFailure(await t.admin.get('/api/exams?semester_id=-1'), 400);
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

  it('returns 404 for a non-numeric exam id', async () => {
    expectFailure(await t.admin.get('/api/exams/abc/submissions'), 404, 'Exam not found');
  });

  it('returns an empty list for an exam with no submissions', async () => {
    const exam = await createExam();
    expect(expectSuccess(await t.admin.get(`/api/exams/${exam.id}/submissions`))).toEqual([]);
  });

  it('returns 404 for an unknown exam', async () => {
    expectFailure(await t.admin.get('/api/exams/999/submissions'), 404, 'Exam not found');
  });
});

describe('GET /api/exams/:id/export', () => {
  it('downloads roll, marks, total, submittedAt sorted by roll number', async () => {
    const exam = await createExam();
    const rolls = ['12313', '2'];

    for (const roll of rolls) await insertStudent(t.db, roll, 'A1', `S${roll}`);

    await submit(exam.share_token, { roll_number: '12313', answers: [0, 2] });
    await submit(exam.share_token, { roll_number: '2', answers: [1, 1] });

    const res = await t.admin.get(`/api/exams/${exam.id}/export`).buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="exam-\d+-submissions\.xlsx"/);

    const [header, first, second] = readXlsx(res.body);

    expect(header).toEqual(['roll', 'marks', 'total', 'submittedAt']);
    expect(first.slice(0, 3)).toEqual(['2', 0, 5]);
    expect(second.slice(0, 3)).toEqual(['12313', 5, 5]);
    expect(String(second[3])).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('returns 404 for an unknown exam', async () => {
    expectFailure(await t.admin.get('/api/exams/999/export'), 404, 'Exam not found');
  });
});

describe('GET /api/exams/:token (public)', () => {
  it('returns questions without the answer key', async () => {
    const exam = await createExam();
    const data = expectSuccess(await request(t.app).get(`/api/exams/${exam.share_token}`));
    expect(data.title).toBe('Quiz 1');
    expect(data.questions).toEqual([
      { type: 'single', question: 'Q1', options: ['A', 'B'], marks: 2 },
      { type: 'single', question: 'Q2', options: ['A', 'B', 'C'], marks: 3 },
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
    const stored = await t.db.getRepository(ExamSubmissionEntity).findOneByOrFail({});
    expect(stored).toMatchObject({ exam_id: exam.id, score: 5, answers: '[0,2]' });
  });

  it('gives partial credit and accepts null for an unanswered question', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = await createExam();
    const data = expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: [0, null] }));
    expect(data).toEqual({ score: 2, max_score: 5 });
  });

  it('grades multiple-answer submissions all-or-nothing', async () => {
    const questions = [
      { type: 'multiple', question: 'Choose two', options: ['A', 'B', 'C'], answers: [0, 2], marks: 4 },
    ];

    const exactRoll = nextRoll();
    await insertStudent(t.db, exactRoll);
    const exactExam = await createExam(questions);
    expect(expectSuccess(await submit(exactExam.share_token, { roll_number: exactRoll, answers: [[2, 0]] }))).toEqual({ score: 4, max_score: 4 });

    const missingRoll = nextRoll();
    await insertStudent(t.db, missingRoll);
    const missingExam = await createExam(questions, 'Missing Quiz');
    expect(expectSuccess(await submit(missingExam.share_token, { roll_number: missingRoll, answers: [[0]] }))).toEqual({ score: 0, max_score: 4 });

    const wrongShapeRoll = nextRoll();
    await insertStudent(t.db, wrongShapeRoll);
    const wrongShapeExam = await createExam(questions, 'Wrong Shape Quiz');
    expect(expectSuccess(await submit(wrongShapeExam.share_token, { roll_number: wrongShapeRoll, answers: [0] }))).toEqual({ score: 0, max_score: 4 });
  });

  it('accepts a submission with no answers and scores zero', async () => {
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1);
    await insertStudent(t.db, r2);
    const exam = await createExam();
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r1 }))).toEqual({ score: 0, max_score: 5 });
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r2, answers: null }))).toEqual({ score: 0, max_score: 5 });
    expect((await t.db.getRepository(ExamSubmissionEntity).find({ order: { id: 'ASC' } })).map((s) => s.answers)).toEqual(['[]', '[]']);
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
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: exam.id, student_id: studentId, answers: '[0,2]', score: 5 });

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
    expect(await t.db.getRepository(ExamSubmissionEntity).count()).toBe(0);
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

describe('exam story', () => {
  const createStoryExam = (story: unknown) =>
    t.admin.post('/api/exams').send({ title: 'Story', questions: sampleQuestions, story, ...openWindow() });
  const getPublic = async (token: string) => expectSuccess(await request(t.app).get(`/api/exams/${token}`));

  it('stores the story and returns it publicly; missing or blank stories return null', async () => {
    const withStory = expectSuccess(await createStoryExam('# Intro\n\nRead **carefully**.'), 201);
    expect((await getPublic(withStory.share_token)).story).toBe('# Intro\n\nRead **carefully**.');

    const blank = expectSuccess(await createStoryExam('   '), 201);
    expect((await getPublic(blank.share_token)).story).toBeNull();

    const none = await createExam();
    expect((await getPublic(none.share_token)).story).toBeNull();
  });

  it('rejects a non-string story', async () => {
    expectFailure(await createStoryExam(123), 400, /story/);
  });
});

describe('exam window', () => {
  const createWindowExam = (starts_at: unknown, ends_at: unknown) =>
    t.admin.post('/api/exams').send({ title: 'Windowed', questions: sampleQuestions, starts_at, ends_at });
  const start = (token: string, roll_number: string) => request(t.app).post(`/api/exams/${token}/start`).send({ roll_number });
  const getPublic = (token: string) => request(t.app).get(`/api/exams/${token}`);

  it('stores the window as UTC and returns it in the list and publicly', async () => {
    const exam = expectSuccess(await createWindowExam('2030-01-01T10:00:00+06:00', '2030-01-01T11:00:00+06:00'), 201);
    const stored = await t.db.getRepository(ExamEntity).findOneByOrFail({ id: exam.id });
    expect(stored).toMatchObject({ starts_at: '2030-01-01T04:00:00.000Z', ends_at: '2030-01-01T05:00:00.000Z' });
    expect(expectSuccess(await getPublic(exam.share_token))).toMatchObject({ starts_at: stored.starts_at, ends_at: stored.ends_at });
    expect(expectSuccess(await t.admin.get('/api/exams'))[0]).toMatchObject({ starts_at: stored.starts_at, ends_at: stored.ends_at });
  });

  it('rejects missing or invalid times, and an end that is not after the start', async () => {
    expectFailure(await createWindowExam(undefined, minutesFromNow(60)), 400, 'starts_at must be an ISO 8601 date-time');
    expectFailure(await createWindowExam(minutesFromNow(0), 'tomorrow'), 400, 'ends_at must be an ISO 8601 date-time');
    expectFailure(await createWindowExam(minutesFromNow(0), 123), 400, 'ends_at must be an ISO 8601 date-time');
    const at = minutesFromNow(30);
    expectFailure(await createWindowExam(at, at), 400, 'ends_at must be after starts_at');
    expectFailure(await createWindowExam(at, minutesFromNow(10)), 400, 'ends_at must be after starts_at');
    expect(await t.db.getRepository(ExamEntity).count()).toBe(0);
  });

  it('hides questions and story until the exam opens, and refuses start and submit', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = expectSuccess(await t.admin.post('/api/exams').send({
      title: 'Later', questions: sampleQuestions, story: '# Secret', starts_at: minutesFromNow(30), ends_at: minutesFromNow(90),
    }), 201);

    expect(expectSuccess(await getPublic(exam.share_token))).toMatchObject({ title: 'Later', questions: [], story: null });
    expectFailure(await start(exam.share_token, roll), 403, 'This exam has not started yet');
    expectFailure(await submit(exam.share_token, { roll_number: roll, answers: [0, 2] }), 403, 'This exam has not started yet');
    expect(await t.db.getRepository(ExamSubmissionEntity).count()).toBe(0);
  });

  it('start returns the seconds until the exam closes', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = expectSuccess(await createWindowExam(minutesFromNow(-5), minutesFromNow(30)), 201);
    const { remaining_seconds } = expectSuccess(await start(exam.share_token, roll));
    expect(remaining_seconds).toBeGreaterThan(30 * 60 - 5);
    expect(remaining_seconds).toBeLessThanOrEqual(30 * 60);
  });

  it('start rejects unknown exams, unknown rolls, students who already submitted, and closed exams', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    const exam = await createExam();
    expectFailure(await start('nope', roll), 404, 'Exam not found');
    expectFailure(await start(exam.share_token, nextRoll()), 404, 'Roll number not found');
    expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: [0, 2] }));
    expectFailure(await start(exam.share_token, roll), 409, "You've already submitted this exam");

    const other = nextRoll();
    await insertStudent(t.db, other);
    const closed = expectSuccess(await createWindowExam(minutesFromNow(-60), minutesFromNow(-1)), 201);
    expectFailure(await start(closed.share_token, other), 403, 'This exam has ended');
  });

  it('accepts a submit within the grace period after closing and rejects one after it', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    // 30s past the close is inside the 60s grace; 2 minutes past is not
    const inGrace = expectSuccess(await createWindowExam(minutesFromNow(-60), minutesFromNow(-0.5)), 201);
    const late = expectSuccess(await createWindowExam(minutesFromNow(-60), minutesFromNow(-2)), 201);

    expectSuccess(await submit(inGrace.share_token, { roll_number: roll, answers: [0, 2] }));
    expectFailure(await submit(late.share_token, { roll_number: roll, answers: [0, 2] }), 403, 'Time is up for this exam');
    expect(await t.db.getRepository(ExamSubmissionEntity).count()).toBe(1);
  });

  it('exams from before the window existed (null times) stay open', async () => {
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    await insertRow(t.db, ExamEntity, { title: 'Legacy', questions: JSON.stringify(sampleQuestions), share_token: 't-legacy' });
    expect(expectSuccess(await start('t-legacy', roll))).toEqual({ remaining_seconds: null });
    expect(expectSuccess(await submit('t-legacy', { roll_number: roll, answers: [0, 2] }))).toEqual({ score: 5, max_score: 5 });
  });
});

describe('EXAM-01: edit an exam', () => {
  const futureWindow = () => ({ starts_at: minutesFromNow(30), ends_at: minutesFromNow(90) });
  const createEditable = async (window = futureWindow()) => {
    const body = { title: 'Editable exam', questions: sampleQuestions, ...window, story: '# Before' };
    const exam = expectSuccess(await t.admin.post('/api/exams').send(body), 201);
    return { exam, body };
  };
  const update = (id: number | string, body: object) => t.admin.put(`/api/exams/${id}`).send(body);
  const detail = async (id: number) => expectSuccess(await t.admin.get(`/api/exams/${id}/detail`));

  it('allows all fields to change before opening and preserves the public link', async () => {
    const { exam, body } = await createEditable();
    const questions = [{ question: 'New Q', options: ['A', 'B', 'C'], answer: 1, marks: 7 }];
    const next = { ...body, title: 'Renamed exam', questions, story: '  ', starts_at: minutesFromNow(40), ends_at: minutesFromNow(100) };
    expect(expectSuccess(await update(exam.id, next))).toEqual({ id: exam.id, title: next.title, share_token: exam.share_token, regraded: 0 });
    expect(await detail(exam.id)).toMatchObject({ ...next, story: null, share_token: exam.share_token });
    expect(expectSuccess(await request(t.app).get(`/api/exams/${exam.share_token}`))).toMatchObject({ title: next.title, questions: [], story: null });
  });

  it('allows wording edits after opening and leaves existing and subsequent scores intact', async () => {
    const { exam, body } = await createEditable(openWindow());
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    expect(expectSuccess(await submit(exam.share_token, { roll_number: roll, answers: [0, 2] }))).toEqual({ score: 5, max_score: 5 });

    const questions = body.questions.map((q) => ({ ...q, question: `${q.question} corrected`, options: q.options.map((o) => `${o} corrected`) }));
    const next = { ...body, title: 'Corrected title', story: '# Corrected', questions };
    expectSuccess(await update(exam.id, next));
    expect(await detail(exam.id)).toMatchObject({ ...next, share_token: exam.share_token });
    expect(expectSuccess(await request(t.app).get(`/api/exams/${exam.share_token}`))).toEqual({
      title: next.title, story: next.story, starts_at: body.starts_at, ends_at: body.ends_at,
      questions: questions.map(({ answer, ...q }) => ({ type: 'single', ...q })),
    });
    expect((await t.db.getRepository(ExamSubmissionEntity).findOneByOrFail({ exam_id: exam.id })).score).toBe(5);
    const other = nextRoll();
    await insertStudent(t.db, other);
    expect(expectSuccess(await submit(exam.share_token, { roll_number: other, answers: [0, 2] }))).toEqual({ score: 5, max_score: 5 });
  });

  it.each([
    ['question count', (body: Awaited<ReturnType<typeof createEditable>>['body']) => ({ questions: [body.questions[0]] })],
    ['option count', (body: Awaited<ReturnType<typeof createEditable>>['body']) => ({ questions: [{ ...body.questions[0], options: ['A', 'B', 'C'] }, body.questions[1]] })],
    ['start time', () => ({ starts_at: minutesFromNow(30) })],
    ['end time', () => ({ ends_at: minutesFromNow(120) })],
    ['extra question fields', (body: Awaited<ReturnType<typeof createEditable>>['body']) => ({ questions: [{ ...body.questions[0], note: 'changed' }, body.questions[1]] })],
  ] as const)('rejects a change to %s after opening without writing anything', async (_name, change) => {
    const { exam, body } = await createEditable(openWindow());
    expectFailure(await update(exam.id, { ...body, title: 'Must not save', ...change(body) }), 409, /after the exam has started/);
    expect(await detail(exam.id)).toMatchObject({ ...body, share_token: exam.share_token });
  });

  it('returns 401 for anonymous detail and update, and 404 for missing or malformed IDs', async () => {
    const { exam, body } = await createEditable();
    expectFailure(await request(t.app).get(`/api/exams/${exam.id}/detail`), 401, 'Not authenticated');
    expectFailure(await request(t.app).put(`/api/exams/${exam.id}`).send(body), 401, 'Not authenticated');
    for (const id of ['99999999', 'not-an-id']) {
      expectFailure(await t.admin.get(`/api/exams/${id}/detail`), 404, 'Exam not found');
      expectFailure(await update(id, body), 404, 'Exam not found');
    }
  });

  it('applies the create schema with strict types and rejects an invalid time window', async () => {
    const { exam, body } = await createEditable();
    expectFailure(await update(exam.id, { ...body, questions: [{ ...body.questions[0], marks: '2' }] }), 400, /marks/);
    expectFailure(await update(exam.id, { ...body, questions: [] }), 400, 'questions must be a non-empty array');
    expectFailure(await update(exam.id, { ...body, ends_at: body.starts_at }), 400, 'ends_at must be after starts_at');
    expectFailure(await update(exam.id, { ...body, starts_at: null }), 400, /date-time/);
    expect(await detail(exam.id)).toMatchObject(body);
  });

  it('treats legacy null times as started, but allows wording changes with null times preserved', async () => {
    const id = await insertRow(t.db, ExamEntity, { title: 'Legacy', questions: JSON.stringify(sampleQuestions), share_token: 'legacy-edit' });
    const body = { title: 'Legacy corrected', questions: sampleQuestions, starts_at: null, ends_at: null, story: ' ' };
    expectSuccess(await update(id, body));
    expect(await detail(id)).toMatchObject({ ...body, story: null, share_token: 'legacy-edit' });
    expectFailure(await update(id, { ...body, ...futureWindow() }), 409, /times/);
    expectFailure(await update(id, { ...body, questions: [sampleQuestions[0]] }), 409, /number of questions/);
  });

  it('locks closed exams on structure and times, and accepts equivalent timestamps with an explicit UTC offset', async () => {
    const { exam, body } = await createEditable({ starts_at: minutesFromNow(-90), ends_at: minutesFromNow(-30) });
    expectSuccess(await update(exam.id, { ...body, title: 'Closed corrected', starts_at: body.starts_at.replace('Z', '+00:00') }));
    expectFailure(await update(exam.id, { ...body, questions: [body.questions[0]] }), 409, /number of questions/);
  });
});

describe('EXAM-02: fix answers and marks after start with regrading', () => {
  const update = (id: number, body: object) => t.admin.put(`/api/exams/${id}`).send(body);
  const createOpen = async () => {
    const body = { title: 'Regrade exam', questions: sampleQuestions, ...openWindow(), story: null };
    const exam = expectSuccess(await t.admin.post('/api/exams').send(body), 201) as {
      id: number;
      title: string;
      share_token: string;
    };
    return { exam, body };
  };

  it('edits a multiple-answer key and regrades exact and partial submissions', async () => {
    const questions = [
      { type: 'multiple', question: 'Choose two', options: ['A', 'B', 'C'], answers: [0, 2], marks: 4 },
    ];
    const body = { title: 'Multiple regrade exam', questions, ...openWindow(), story: null };
    const exam = expectSuccess(await t.admin.post('/api/exams').send(body), 201) as {
      id: number;
      title: string;
      share_token: string;
    };
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1);
    await insertStudent(t.db, r2);

    expect(expectSuccess(await submit(exam.share_token, { roll_number: r1, answers: [[0, 2]] }))).toEqual({ score: 4, max_score: 4 });
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r2, answers: [[0]] }))).toEqual({ score: 0, max_score: 4 });

    const changed = [{
      type: 'multiple',
      question: 'Choose two',
      options: ['A', 'B', 'C'],
      answers: [1, 2],
      marks: 4,
    }];
    const res = expectSuccess(await update(exam.id, { ...body, questions: changed }));
    expect(res.regraded).toBe(2);

    const rows = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/submissions`)) as { roll_number: string; score: number }[];
    expect(rows.find((row) => row.roll_number === r1)?.score).toBe(0);
    expect(rows.find((row) => row.roll_number === r2)?.score).toBe(0);

    const r3 = nextRoll();
    await insertStudent(t.db, r3);
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r3, answers: [[2, 1]] }))).toEqual({ score: 4, max_score: 4 });
  });

  it('regrades all existing submissions from stored answers when a correct answer changes', async () => {
    const { exam, body } = await createOpen();
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1, 'A1', 'Student One');
    await insertStudent(t.db, r2, 'A1', 'Student Two');

    // Original key: Q1=0 (2 marks), Q2=2 (3 marks).
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r1, answers: [0, 2] }))).toEqual({ score: 5, max_score: 5 });
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r2, answers: [1, 2] }))).toEqual({ score: 3, max_score: 5 });

    // Flip Q1 answer from 0 to 1.
    const nextQuestions = [{ ...body.questions[0], answer: 1 }, body.questions[1]];
    const res = expectSuccess(await update(exam.id, { ...body, questions: nextQuestions }));
    expect(res).toEqual({ id: exam.id, title: body.title, share_token: exam.share_token, regraded: 2 });

    const rows = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/submissions`)) as { roll_number: string; score: number }[];
    expect(rows.find((r) => r.roll_number === r1)?.score).toBe(3);
    expect(rows.find((r) => r.roll_number === r2)?.score).toBe(5);

    // Subsequent submissions use the updated answer key too.
    const r3 = nextRoll();
    await insertStudent(t.db, r3, 'A1', 'Student Three');
    expect(expectSuccess(await submit(exam.share_token, { roll_number: r3, answers: [1, 2] }))).toEqual({ score: 5, max_score: 5 });
  });

  it('regrades submissions when marks change, including fractional marks', async () => {
    const { exam, body } = await createOpen();
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1);
    await insertStudent(t.db, r2);

    await submit(exam.share_token, { roll_number: r1, answers: [0, 2] });
    await submit(exam.share_token, { roll_number: r2, answers: [0, null] });

    const nextQuestions = [
      { ...body.questions[0], marks: 1.5 },
      { ...body.questions[1], marks: 2.25 },
    ];
    const res = expectSuccess(await update(exam.id, { ...body, questions: nextQuestions }));
    expect(res.regraded).toBe(2);

    const rows = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/submissions`)) as { roll_number: string; score: number }[];
    expect(rows.find((r) => r.roll_number === r1)?.score).toBeCloseTo(3.75);
    expect(rows.find((r) => r.roll_number === r2)?.score).toBeCloseTo(1.5);
  });

  it('does not regrade when only wording changes or when there are zero submissions', async () => {
    const { exam, body } = await createOpen();
    // Answer change with zero submissions returns regraded: 0.
    const changedKey = [{ ...body.questions[0], answer: 1 }, body.questions[1]];
    expect(expectSuccess(await update(exam.id, { ...body, questions: changedKey })).regraded).toBe(0);

    const roll = nextRoll();
    await insertStudent(t.db, roll);
    await submit(exam.share_token, { roll_number: roll, answers: [1, 2] });

    // Wording-only change leaves regraded: 0 and keeps the score intact.
    const wordingOnly = changedKey.map((q) => ({ ...q, question: `${q.question} edited` }));
    expect(expectSuccess(await update(exam.id, { ...body, title: 'Reworded', questions: wordingOnly })).regraded).toBe(0);
    expect((await t.db.getRepository(ExamSubmissionEntity).findOneByOrFail({ exam_id: exam.id })).score).toBe(5);
  });

  it('still rejects changing the number of questions after start and keeps scores untouched', async () => {
    const { exam, body } = await createOpen();
    const roll = nextRoll();
    await insertStudent(t.db, roll);
    await submit(exam.share_token, { roll_number: roll, answers: [0, 2] });

    expectFailure(await update(exam.id, { ...body, questions: [body.questions[0]] }), 409, /number of questions/);
    expect((await t.db.getRepository(ExamSubmissionEntity).findOneByOrFail({ exam_id: exam.id })).score).toBe(5);
  });
});

describe('legacy questions without type', () => {
  it('loads publicly with type "single", grades submissions identically, and exports max score', async () => {
    const [r1, r2] = [nextRoll(), nextRoll()];
    await insertStudent(t.db, r1, 'A1', 'Legacy One');
    await insertStudent(t.db, r2, 'A1', 'Legacy Two');
    const examId = await insertRow(t.db, ExamEntity, {
      title: 'Old Exam',
      questions: JSON.stringify(sampleQuestions),
      share_token: 't-old-no-type',
    });

    const pub = expectSuccess(await request(t.app).get('/api/exams/t-old-no-type'));
    expect(pub.questions).toEqual([
      { type: 'single', question: 'Q1', options: ['A', 'B'], marks: 2 },
      { type: 'single', question: 'Q2', options: ['A', 'B', 'C'], marks: 3 },
    ]);
    expect(JSON.stringify(pub)).not.toContain('answer');

    expect(expectSuccess(await t.admin.get(`/api/exams/${examId}/detail`)).questions).toEqual(
      sampleQuestions.map((q) => ({ type: 'single', ...q })),
    );

    expect(expectSuccess(await submit('t-old-no-type', { roll_number: r1, answers: [0, 2] }))).toEqual({ score: 5, max_score: 5 });
    expect(expectSuccess(await submit('t-old-no-type', { roll_number: r2, answers: [0, 1] }))).toEqual({ score: 2, max_score: 5 });

    const res = await t.admin.get(`/api/exams/${examId}/export`).buffer(true).parse(binary);
    expect(res.status).toBe(200);
    const [, first] = readXlsx(res.body);
    expect(first[2]).toBe(5);
  });
});

describe('GET /api/exams/:id/analysis', () => {
  async function addSubmission(examId: number, answers: unknown[]) {
    const student_id = await insertStudent(t.db, nextRoll());
    await insertRow(t.db, ExamSubmissionEntity, { exam_id: examId, student_id, answers: JSON.stringify(answers), score: 0 });
  }

  it('counts answers per question, treating null, out-of-range and missing entries as no answer', async () => {
    const exam = await createExam();

    await addSubmission(exam.id, [0, 2]);
    await addSubmission(exam.id, [0, 1]);
    await addSubmission(exam.id, [1, null]);
    await addSubmission(exam.id, [7, -1]);
    await addSubmission(exam.id, [0]);

    const data = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/analysis`));

    expect(data).toEqual({
      submission_count: 5,
      questions: [
        { index: 0, question: 'Q1', marks: 2, answered: 4, correct: 3, percent_correct: 60, option_counts: [3, 1], correct_options: [0] },
        { index: 1, question: 'Q2', marks: 3, answered: 2, correct: 1, percent_correct: 20, option_counts: [0, 1, 1], correct_options: [2] },
      ],
    });
  });

  it('counts every selected option of a multiple-answer question', async () => {
    const exam = await createExam([{ type: 'multiple', question: 'Q1', options: ['A', 'B', 'C'], answers: [0, 2], marks: 2 }]);

    await addSubmission(exam.id, [[2, 0]]);
    await addSubmission(exam.id, [[0]]);
    await addSubmission(exam.id, [[]]);
    await addSubmission(exam.id, [null]);

    const data = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/analysis`));

    expect(data.questions).toEqual([
      { index: 0, question: 'Q1', marks: 2, answered: 2, correct: 1, percent_correct: 25, option_counts: [2, 0, 1], correct_options: [0, 2] },
    ]);
  });

  it('rounds percent_correct to one decimal', async () => {
    const exam = await createExam();

    await addSubmission(exam.id, [0, 2]);
    await addSubmission(exam.id, [0, 2]);
    await addSubmission(exam.id, [1, 0]);

    const data = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/analysis`));

    expect(data.questions.map((q: { percent_correct: number }) => q.percent_correct)).toEqual([66.7, 66.7]);
  });

  it('returns null percentages when there are no submissions', async () => {
    const exam = await createExam();

    const data = expectSuccess(await t.admin.get(`/api/exams/${exam.id}/analysis`));

    expect(data.submission_count).toBe(0);
    expect(data.questions).toMatchObject([
      { answered: 0, correct: 0, percent_correct: null, option_counts: [0, 0] },
      { answered: 0, correct: 0, percent_correct: null, option_counts: [0, 0, 0] },
    ]);
  });

  it('returns 404 for an unknown exam', async () => {
    expectFailure(await t.admin.get('/api/exams/999999/analysis'), 404, 'Exam not found');
  });
});
