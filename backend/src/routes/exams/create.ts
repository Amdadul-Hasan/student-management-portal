import Joi from 'joi';
import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, type CreateExamResult } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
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
});

export default function create(db: Knex): Router {
  const router = Router();

  router.post('/exams', requireAdmin, async (req, res) => {
    // convert: false so "5" is not accepted as a number
    const { error } = bodySchema.validate(req.body ?? {}, { abortEarly: true, convert: false });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const { title, questions } = req.body;
    const token = generateToken();
    const [id] = await db('exams').insert({ title, questions: JSON.stringify(questions), share_token: token });
    const data: CreateExamResult = { id, title, share_token: token };

    return createReply(res, 201, { data });
  });

  return router;
}
