import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { createReply, normalizeQuestions, type CreateExamResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity } from '../../schemas';
import { generateToken } from '../../util/token';
import { getActiveSemester } from '../../util/semester';
import { bodySchema } from './schema';



// Readable link like /exam/quiz-1, so students can type it. Duplicate titles get -2, -3, ...
// Titles with no latin letters or digits (e.g. Bangla only) fall back to a random token.
// ponytail: check-then-insert, two admins creating the same title at once could hit the unique index (500).
async function uniqueSlug(db: DataSource, title: string): Promise<string> {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

  if (!base) return generateToken();

  const exams = db.getRepository(ExamEntity);
  let slug = base;

  for (let n = 2; await exams.existsBy({ share_token: slug }); n++) slug = `${base}-${n}`;

  return slug;
}

const router = Router();

router.post('/exams', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  // convert: false so "5" is not accepted as a number
  const { error } = bodySchema.validate(req.body ?? {}, { abortEarly: true, convert: false });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const { title } = req.body;
  const questions = normalizeQuestions(req.body.questions);
  // Stored as UTC so comparisons don't depend on the offset the client sent.
  const starts_at = new Date(req.body.starts_at).toISOString();
  const ends_at = new Date(req.body.ends_at).toISOString();

  if (ends_at <= starts_at) return createReply(res, 400, { error: 'ends_at must be after starts_at' });

  // Blank stories are stored as null so clients only need to check for a truthy value.
  const story: string | null = req.body.story?.trim() ? req.body.story : null;
  const token = await uniqueSlug(db, title);
  const activeSemester = await getActiveSemester(db);
  if (!activeSemester) return createReply(res, 409, { error: 'No active semester' });
  const result = await db.getRepository(ExamEntity).insert({ title, questions: JSON.stringify(questions), starts_at, ends_at, story, share_token: token, semester_id: activeSemester.id });
  const id: number = result.identifiers[0].id;
  const data: CreateExamResult = { id, title, share_token: token };

  return createReply(res, 201, { data });
});

export default router;
