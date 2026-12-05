import { Router } from 'express';
import writeXlsxFile from 'write-excel-file/node';
import { createReply, gradeSubmission, type Question } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity, ExamSubmissionEntity, StudentEntity } from '../../schemas';
import { toId } from '../../util/id';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// DB timestamps are UTC 'YYYY-MM-DD HH:MM:SS'.
const parseUtc = (utc: string) => new Date(utc.replace(' ', 'T') + 'Z');

const router = Router();

// One row per submission, sorted by roll number. total is the exam's max score.
router.get('/exams/:id/export', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const exam = await db.getRepository(ExamEntity).findOneBy({ id: toId(req.params.id) });

  if (!exam) return createReply(res, 404, { error: 'Exam not found' });

  const rows: { roll_number: string; score: number; submitted_at: string }[] = await db.getRepository(ExamSubmissionEntity)
    .createQueryBuilder('es')
    .innerJoin(StudentEntity, 's', 's.id = es.student_id')
    .where('es.exam_id = :examId', { examId: exam.id })
    .select('s.roll_number', 'roll_number')
    .addSelect('es.score', 'score')
    .addSelect('es.submitted_at', 'submitted_at')
    .getRawMany();

  // Roll numbers are text, so sort them as numbers here ('2' before '12313').
  rows.sort((a, b) => a.roll_number.localeCompare(b.roll_number, undefined, { numeric: true }));

  const { maxScore } = gradeSubmission(JSON.parse(exam.questions) as Question[], []);
  const header = ['roll', 'marks', 'total', 'submittedAt'].map((value) => ({ value, fontWeight: 'bold' as const }));
  const body = rows.map((r) => [
    { value: r.roll_number },
    { value: r.score, type: Number },
    { value: maxScore, type: Number },
    { value: parseUtc(r.submitted_at).toISOString() },
  ]);
  const buffer = await writeXlsxFile([header, ...body], {
    sheet: 'Submissions',
    columns: [{ width: 16 }, { width: 10 }, { width: 10 }, { width: 24 }],
  }).toBuffer();

  res.setHeader('Content-Type', XLSX_TYPE);
  res.setHeader('Content-Disposition', `attachment; filename="exam-${exam.id}-submissions.xlsx"`);

  return res.send(buffer);
});

export default router;
