import Joi from 'joi';
import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { createReply, type CreateExamResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { ExamEntity } from '../../schemas';
import { generateToken } from '../../util/token';

const bodySchema = Joi.object({
  title: Joi.string().required().messages({
    'any.required': 'title is required',
    'string.base': 'title is required',
    'string.empty': 'title is required',
  }),
  questions: Joi.array().min(1).required().items(
    Joi.object({
      // non-empty once trimmed; pattern (not .trim()) so the stored text stays as sent
      question: Joi.string().pattern(/\S/).required().messages({
        'any.required': '"question" must be a non-empty string',
        'string.base': '"question" must be a non-empty string',
        'string.empty': '"question" must be a non-empty string',
        'string.pattern.base': '"question" must be a non-empty string',
      }),
      options: Joi.array().min(2).required().items(Joi.string().allow('')).messages({
        'any.required': '"options" must be an array of at least 2 strings',
        'array.base': '"options" must be an array of at least 2 strings',
        'array.min': '"options" must be an array of at least 2 strings',
        'string.base': '"options" must be an array of at least 2 strings',
      }),
      // a valid index into this question's own options
      answer: Joi.number().integer().min(0).less(Joi.ref('options.length')).required().messages({
        'any.required': '"answer" must be a valid option index',
        'number.base': '"answer" must be a valid option index',
        'number.integer': '"answer" must be a valid option index',
        'number.min': '"answer" must be a valid option index',
        'number.less': '"answer" must be a valid option index',
      }),
      marks: Joi.number().greater(0).required().messages({
        'any.required': '"marks" must be a positive number',
        'number.base': '"marks" must be a positive number',
        'number.greater': '"marks" must be a positive number',
      }),
    }).unknown(true),
  ).messages({
    'any.required': 'questions must be a non-empty array',
    'array.base': 'questions must be a non-empty array',
    'array.min': 'questions must be a non-empty array',
  }),
  // isoDate, not Joi.date(): convert: false makes Joi.date() reject every string
  starts_at: Joi.string().isoDate().required().messages({
    'any.required': 'starts_at must be an ISO 8601 date-time',
    'string.base': 'starts_at must be an ISO 8601 date-time',
    'string.empty': 'starts_at must be an ISO 8601 date-time',
    'string.isoDate': 'starts_at must be an ISO 8601 date-time',
  }),
  ends_at: Joi.string().isoDate().required().messages({
    'any.required': 'ends_at must be an ISO 8601 date-time',
    'string.base': 'ends_at must be an ISO 8601 date-time',
    'string.empty': 'ends_at must be an ISO 8601 date-time',
    'string.isoDate': 'ends_at must be an ISO 8601 date-time',
  }),
  story: Joi.string().allow('', null).messages({
    'string.base': 'story must be a string',
  }),
});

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

  const { title, questions } = req.body;
  // Stored as UTC so comparisons don't depend on the offset the client sent.
  const starts_at = new Date(req.body.starts_at).toISOString();
  const ends_at = new Date(req.body.ends_at).toISOString();

  if (ends_at <= starts_at) return createReply(res, 400, { error: 'ends_at must be after starts_at' });

  // Blank stories are stored as null so clients only need to check for a truthy value.
  const story: string | null = req.body.story?.trim() ? req.body.story : null;
  const token = await uniqueSlug(db, title);
  const result = await db.getRepository(ExamEntity).insert({ title, questions: JSON.stringify(questions), starts_at, ends_at, story, share_token: token });
  const id: number = result.identifiers[0].id;
  const data: CreateExamResult = { id, title, share_token: token };

  return createReply(res, 201, { data });
});

export default router;
