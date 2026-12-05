import Joi from 'joi';
import { Router } from 'express';
import type { Knex } from 'knex';
import { createReply, SECTIONS } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';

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

export default function bulkCreate(db: Knex): Router {
  const router = Router();

  router.post('/students/bulk', requireAdmin, async (req, res) => {
    // All-or-nothing: any invalid row rejects the whole request before an insert.
    const { error, value } = bulkCreateSchema.validate(req.body ?? {}, {
      abortEarly: true,
      errors: { wrap: { label: false } },
    });

    if (error) return createReply(res, 400, { error: error.details[0].message });

    const students: { roll_number: string | number; name: string; section: string; email?: string | null }[] = value.students;
    const inserted = await db.transaction(async (trx) => {
      let count = 0;

      for (const s of students) {
        // Existing roll numbers are skipped, not errors. RETURNING yields a row only when one was inserted.
        const rows = await trx('students')
          .insert({
            roll_number: String(s.roll_number),
            name: s.name,
            email: s.email ? s.email.trim() : null,
            section: s.section,
          })
          .onConflict('roll_number').ignore()
          .returning('id');

        if (rows.length > 0) count++;
      }

      return count;
    });

    return createReply(res, 201, { data: { inserted, skipped: students.length - inserted } });
  });

  return router;
}
