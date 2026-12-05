import Joi from 'joi';
import { Router } from 'express';
import { In } from 'typeorm';
import { createReply, SECTIONS, type Section } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity } from '../../schemas';

const bulkCreateSchema = Joi.object({
  students: Joi.array().min(1).required().items({
    roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
      .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
    name: Joi.string().required(),
    section: Joi.string().valid(...SECTIONS).required()
      .messages({ 'any.only': 'section must be one of {{#valids}}', 'any.required': 'section is required' }),
    email: Joi.string().trim().allow('', null).pattern(/^[^\s@]+@[^\s@]+$/)
      .messages({ 'string.pattern.base': 'email is not valid' }),
  }).messages({ 'array.min': 'students must be a non-empty array', 'array.base': 'students must be a non-empty array' }),
}).unknown(true);

const router = Router();

router.post('/students/bulk', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  // All-or-nothing: any invalid row rejects the whole request before an insert.
  const { error, value } = bulkCreateSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const students: { roll_number: string | number; name: string; section: string; email?: string | null }[] = value.students;
  const rows = students.map((s) => ({
    roll_number: String(s.roll_number),
    name: s.name,
    email: s.email ? s.email.trim() : null,
    section: s.section as Section,
  }));
  const repo = db.getRepository(StudentEntity);
  const rollNumbers = rows.map((r) => r.roll_number);
  const existing = await repo.count({ where: { roll_number: In(rollNumbers) } });

  // Existing roll numbers (and repeats within the request) are skipped, not errors. A single
  // INSERT OR IGNORE is atomic, so no transaction is needed.
  await repo.createQueryBuilder().insert().values(rows).orIgnore().execute();

  const inserted = new Set(rollNumbers).size - existing;

  return createReply(res, 201, { data: { inserted, skipped: students.length - inserted } });
});

export default router;
