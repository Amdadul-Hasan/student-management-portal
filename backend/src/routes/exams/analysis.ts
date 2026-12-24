import { Router } from 'express';
import { createReply, gradeSubmission, parseQuestions, type ExamAnalysis, type Question } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity, ExamSubmissionEntity } from '../../schemas';
import { toId } from '../../util/id';

const router = Router();

function analyseQuestion(question: Question, index: number, submissions: unknown[][]) {
  const optionCounts = question.options.map(() => 0);
  let answered = 0;
  let correct = 0;

  const isOption = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < question.options.length;

  for (const answers of submissions) {
    const given = answers[index];
    // single-choice answers are a number, multiple-answer ones an array of numbers
    const values: unknown[] = question.type === 'multiple' ? (Array.isArray(given) ? given : []) : [given];
    const selected = [...new Set(values.filter(isOption))];
    // null, missing and out-of-range entries are all "no answer"
    if (selected.length === 0) continue;
    answered++;
    for (const option of selected) optionCounts[option]++;
    if (gradeSubmission([question], [given]).score > 0) correct++;
  }

  return {
    index,
    question: question.question,
    marks: question.marks,
    answered,
    correct,
    // unanswered counts as wrong; rounded to one decimal
    percent_correct: submissions.length ? Math.round((correct / submissions.length) * 1000) / 10 : null,
    option_counts: optionCounts,
    correct_options: question.type === 'multiple' ? question.answers : [question.answer],
  };
}

router.get('/exams/:id/analysis', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ id: toId(req.params.id) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const rows = await db.getRepository(ExamSubmissionEntity).findBy({ exam_id: exam.id });
  const submissions = rows.map((r): unknown[] => {
    const parsed: unknown = JSON.parse(r.answers);
    return Array.isArray(parsed) ? parsed : [];
  });

  const data: ExamAnalysis = {
    submission_count: submissions.length,
    questions: parseQuestions(exam.questions).map((q, i) => analyseQuestion(q, i, submissions)),
  };
  return createReply(res, 200, { data });
});

export default router;
