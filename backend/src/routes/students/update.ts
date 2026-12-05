import Joi from 'joi';
import { Router } from 'express';
import { createReply, SECTIONS, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity } from '../../schemas';
import { toId } from '../../util/id';

const updateStudentSchema = Joi.object({
  roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
    .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
  name: Joi.string().required(),
  section: Joi.string().valid(...SECTIONS)
    .messages({ 'any.only': 'section must be one of {{#valids}}' }),
  email: Joi.string().trim().allow('', null).pattern(/^[^\s@]+@[^\s@]+$/)
    .messages({ 'string.pattern.base': 'email is not valid' }),
}).unknown(true);

const router = Router();

router.put('/students/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = updateStudentSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const id = toId(req.params.id);
  const roll_number = String(value.roll_number);
  const email: string | null = value.email ? value.email.trim() : null;

  try {
    // section is only changed when the request sends one
    const students = db.getRepository(StudentEntity);
    const { affected } = await students.update({ id }, {
      roll_number,
      name: value.name,
      email,
      ...(value.section !== undefined && { section: value.section }),
    });

    if (affected === 0) return createReply(res, 404, { error: 'Student not found' });

    const student: Student = await students.findOneByOrFail({ id });

    return createReply(res, 200, { data: student });
  } catch (err: any) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return createReply(res, 409, { error: `Roll number ${roll_number} already exists` });
    }

    throw err;
  }
});

export default router;
