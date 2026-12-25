import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity, EnrollmentEntity, SectionEntity, SemesterEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const createStudentSchema = Joi.object({
  roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
    .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
  name: Joi.string().required(),
  section: Joi.string().required()
    .messages({ 'any.required': 'section is required' }),
  semester_id: Joi.number().integer().min(1),
  email: Joi.string().trim().allow('', null).pattern(/^[^\s@]+@[^\s@]+$/)
    .messages({ 'string.pattern.base': 'email is not valid' }),
}).unknown(true);

const router = Router();

router.post('/students', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = createStudentSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const roll_number = String(value.roll_number);
  const email: string | null = value.email ? value.email.trim() : null;
  const semesterId = value.semester_id as number | undefined;

  if (semesterId !== undefined) {
    const exists = await db.getRepository(SemesterEntity).existsBy({ id: semesterId });
    if (!exists) return createReply(res, 400, { error: `Semester ${semesterId} not found` });
  }

  const resolvedSemesterId = semesterId ?? (await getActiveSemester(db))?.id;

  if (resolvedSemesterId === undefined) {
    return createReply(res, 404, { error: 'No active semester' });
  }

  const section = await db.getRepository(SectionEntity).findOneBy({ semester_id: resolvedSemesterId, name: value.section });

  if (!section) {
    return createReply(res, 400, { error: `Section ${value.section} does not exist for this semester` });
  }

  try {
    const student: Student = await db.transaction(async (manager) => {
      const students = manager.getRepository(StudentEntity);
      const result = await students.insert({ roll_number, name: value.name, email, section: value.section });
      const id: number = result.identifiers[0].id;

      await manager.getRepository(EnrollmentEntity).insert({
        student_id: id,
        semester_id: resolvedSemesterId,
        section_id: section.id,
      });

      return { id, roll_number, name: value.name, email, section: value.section };
    });

    return createReply(res, 201, { data: student });
  } catch (err: any) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return createReply(res, 409, { error: `Roll number ${roll_number} already exists` });
    }

    throw err;
  }
});

export default router;
