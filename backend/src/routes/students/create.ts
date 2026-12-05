import Joi from 'joi';
import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, SECTIONS, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

const createStudentSchema = Joi.object({
  roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
    .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
  name: Joi.string().required(),
  section: Joi.string().valid(...SECTIONS).required()
    .messages({ 'any.only': 'section must be one of {{#valids}}', 'any.required': 'section is required' }),
  email: Joi.string().trim().allow('', null).pattern(/^[^\s@]+@[^\s@]+$/)
    .messages({ 'string.pattern.base': 'email is not valid' }),
}).unknown(true);

export default function create(db: Knex): Router {
  const router = Router();

  router.post('/students', requireAdmin, async (req, res) => {
    const { error, value } = createStudentSchema.validate(req.body ?? {}, {
      abortEarly: true,
      errors: { wrap: { label: false } },
    });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const roll_number = String(value.roll_number);
    const email: string | null = value.email ? value.email.trim() : null;

    try {
      const [id] = await db('students').insert({ roll_number, name: value.name, email, section: value.section });
      const student: Student = { id, roll_number, name: value.name, email, section: value.section };

      return createReply(res, 201, { data: student });
    } catch (err: any) {
      if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return createReply(res, 409, { error: `Roll number ${roll_number} already exists` });
      }

      throw err;
    }
  });

  return router;
}
