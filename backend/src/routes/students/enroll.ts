import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity, EnrollmentEntity, SectionEntity, SemesterEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const enrollStudentSchema = Joi.object({
  roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
    .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
  section: Joi.string().required()
    .messages({ 'any.required': 'section is required' }),
  semester_id: Joi.number().integer().min(1),
}).unknown(true);

const router = Router();

router.post('/enrollments', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = enrollStudentSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

    const rollNumber = String(value.roll_number);
  const student = await db.getRepository(StudentEntity).findOneBy({ roll_number: rollNumber });

  if (!student) return createReply(res, 404, { error: `Student with roll number ${rollNumber} not found` });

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

  const enrollments = db.getRepository(EnrollmentEntity);
  const alreadyEnrolled = await enrollments.existsBy({ student_id: student.id, semester_id: resolvedSemesterId });
  if (alreadyEnrolled) {
    return createReply(res, 409, { error: 'Student is already enrolled in this semester' });
  }

  await enrollments.insert({ student_id: student.id, semester_id: resolvedSemesterId, section_id: section.id });
  
  const result: Student = { id: student.id, roll_number: student.roll_number, name: student.name, email: student.email, section: value.section };

  return createReply(res, 201, { data: result });
});

export default router;