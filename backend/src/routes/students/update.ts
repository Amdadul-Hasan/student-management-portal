import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Student, type Section } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity, EnrollmentEntity, SectionEntity, SemesterEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';
import { toId } from '../../util/id';

const updateStudentSchema = Joi.object({
  roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
    .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
  name: Joi.string().required(),
  section: Joi.string(),
  semester_id: Joi.number().integer().min(1),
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
  const semesterId = value.semester_id as number | undefined;

  if (semesterId !== undefined) {
    const exists = await db.getRepository(SemesterEntity).existsBy({ id: semesterId });
    if (!exists) return createReply(res, 400, { error: `Semester ${semesterId} not found` });
  }

  const resolvedSemesterId = semesterId ?? (await getActiveSemester(db))?.id;

  let section: SectionEntity | null = null;
  if (value.section !== undefined) {
    if (resolvedSemesterId === undefined) {
      return createReply(res, 404, { error: 'No active semester' });
    }
    section = await db.getRepository(SectionEntity).findOneBy({ semester_id: resolvedSemesterId, name: value.section });
    if (!section) return createReply(res, 400, { error: `Section ${value.section} does not exist for this semester` });
  }

  try {
    const result = await db.transaction(async (manager) => {
      const students = manager.getRepository(StudentEntity);
                  const updatePayload: Partial<StudentEntity> = { roll_number, name: value.name, email };
      if (section !== null) {
        updatePayload.section = section.name as Section;
      }
      const { affected } = await students.update({ id }, updatePayload);

      if (affected === 0) return null;

      let currentSectionName = section?.name;

      if (section !== null && resolvedSemesterId !== undefined) {
        // section was given: update or create this student's enrollment for that semester
        const enrollments = manager.getRepository(EnrollmentEntity);
        const existing = await enrollments.findOneBy({ student_id: id, semester_id: resolvedSemesterId });

        if (existing) {
          await enrollments.update({ id: existing.id }, { section_id: section.id });
        } else {
          await enrollments.insert({ student_id: id, semester_id: resolvedSemesterId, section_id: section.id });
        }
      } else if (resolvedSemesterId !== undefined) {
        // section wasn't given: report their real current section for this semester, not the stale column
        const enrollment = await manager.getRepository(EnrollmentEntity).findOneBy({ student_id: id, semester_id: resolvedSemesterId });
        if (enrollment) {
          const enrolledSection = await manager.getRepository(SectionEntity).findOneBy({ id: enrollment.section_id });
          currentSectionName = enrolledSection?.name;
        }
      }

      const row = await students.findOneByOrFail({ id });
      return { ...row, section: currentSectionName ?? row.section } as Student;
    });

    if (result === null) return createReply(res, 404, { error: 'Student not found' });

    return createReply(res, 200, { data: result });
  } catch (err: any) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return createReply(res, 409, { error: `Roll number ${roll_number} already exists` });
    }

    throw err;
  }
});

export default router;
