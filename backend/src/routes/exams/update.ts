import { isDeepStrictEqual } from 'node:util';
import { Router } from 'express';
import {
  createReply,
  gradeSubmission,
  normalizeQuestions,
  parseQuestions,
  type ExamRow,
  type ExamUpdateInput,
  type Question,
  type UpdateExamResult,
} from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity, ExamSubmissionEntity } from '../../schemas';
import { notOpenYet } from '../../util/exam-timer';
import { toId } from '../../util/id';
import { updateBodySchema } from './schema';

// After start, wording, answers and marks may change (submissions are regraded).
// Question count, option count, times and extra fields stay locked.
export function lockedEditError(exam: Pick<ExamRow, 'questions' | 'starts_at' | 'ends_at'>, next: ExamUpdateInput): string | null {
  if (exam.starts_at !== next.starts_at || exam.ends_at !== next.ends_at) return 'Cannot change exam times after the exam has started';

  const previous = parseQuestions(exam.questions);
  if (previous.length !== next.questions.length) return 'Cannot change the number of questions after the exam has started';

  for (const [i, old] of previous.entries()) {
    const updated = next.questions[i];
    if (old.options.length !== updated.options.length) return 'Cannot change the number of options after the exam has started';

    // Blank the editable fields; every other field (including extras) stays locked.
    const oldLocked = old.type === 'single'
      ? { ...old, question: '', options: [], answer: 0, marks: 0 }
      : { ...old, question: '', options: [], answers: [], marks: 0 };
    const newLocked = updated.type === 'single'
      ? { ...updated, question: '', options: [], answer: 0, marks: 0 }
      : { ...updated, question: '', options: [], answers: [], marks: 0 };

    if (!isDeepStrictEqual(oldLocked, newLocked)) return 'Cannot change other question fields after the exam has started';
  }

  return null;
}

export function gradingChanged(previous: Question[], next: Question[]): boolean {
  return previous.length !== next.length
    || previous.some((old, i) => {
      const updated = next[i];

      if (old.type !== updated.type || old.marks !== updated.marks) return true;

      if (old.type === 'single' && updated.type === 'single') {
        return old.answer !== updated.answer;
      }

      if (old.type === 'multiple' && updated.type === 'multiple') {
        const oldAnswers = [...old.answers].sort((a, b) => a - b);
        const newAnswers = [...updated.answers].sort((a, b) => a - b);
        return !isDeepStrictEqual(oldAnswers, newAnswers);
      }

      return true;
    });
}

const router = Router();

router.put('/exams/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const exams = db.getRepository(ExamEntity);
  const exam = await exams.findOneBy({ id: toId(req.params.id) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const { error } = updateBodySchema.validate(req.body ?? {}, { abortEarly: true, convert: false });
  if (error) return createReply(res, 400, { error: error.details[0].message });

  const body: ExamUpdateInput = { ...req.body, questions: normalizeQuestions(req.body.questions) };
  const starts_at = body.starts_at === null ? null : new Date(body.starts_at).toISOString();
  const ends_at = body.ends_at === null ? null : new Date(body.ends_at).toISOString();
  const story = body.story?.trim() ? body.story : null;
  const next = { ...body, starts_at, ends_at, story };

  const lockedError = lockedEditError(exam, next);
  if (!notOpenYet(exam.starts_at)) {
    if (lockedError) return createReply(res, 409, { error: lockedError });
  } else if (starts_at === null || ends_at === null) {
    return createReply(res, 400, { error: 'starts_at and ends_at must be ISO 8601 date-times' });
  }

  if (starts_at !== null && ends_at !== null && ends_at <= starts_at) {
    return createReply(res, 400, { error: 'ends_at must be after starts_at' });
  }

  const previousQuestions = parseQuestions(exam.questions);
  const needsRegrade = gradingChanged(previousQuestions, body.questions);

  const regraded = await db.transaction(async (manager) => {
    const txExams = manager.getRepository(ExamEntity);

    // Match the snapshot so concurrent edits cannot overwrite a newer schedule or answer key.
    const query = txExams.createQueryBuilder().update().set({
      title: body.title, questions: JSON.stringify(body.questions), starts_at, ends_at, story,
    }).where('id = :id', { id: exam.id })
      .andWhere('starts_at IS :oldStart AND ends_at IS :oldEnd', { oldStart: exam.starts_at, oldEnd: exam.ends_at })
      .andWhere('questions = :oldQuestions AND title = :oldTitle AND story IS :oldStory', { oldQuestions: exam.questions, oldTitle: exam.title, oldStory: exam.story });

    // A structural edit must still be before the opening boundary when SQLite writes it.
    if (lockedError) query.andWhere("starts_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");

    const result = await query.execute();
    if (!result.affected) return null;

    if (!needsRegrade) return 0;

    const txSubmissions = manager.getRepository(ExamSubmissionEntity);
    const submissions = await txSubmissions.findBy({ exam_id: exam.id });

    for (const submission of submissions) {
      const answers = JSON.parse(submission.answers) as unknown;
      const { score } = gradeSubmission(body.questions, answers);
      await txSubmissions.update({ id: submission.id }, { score });
    }

    return submissions.length;
  });

  if (regraded === null) return createReply(res, 409, { error: 'Exam changed while editing; reload and try again' });

  const data: UpdateExamResult = { id: exam.id, title: body.title, share_token: exam.share_token, regraded };
  return createReply(res, 200, { data });
});

export default router;
