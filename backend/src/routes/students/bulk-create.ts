import Joi from 'joi';
import { Router } from 'express';
import { In } from 'typeorm';
import { createReply, type Section } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity, EnrollmentEntity, SectionEntity, SemesterEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const bulkCreateSchema = Joi.object({
  semester_id: Joi.number().integer().min(1),
  students: Joi.array().min(1).required().items({
    roll_number: Joi.alternatives(Joi.string(), Joi.number()).required()
      .messages({ 'alternatives.types': 'roll_number is required', 'alternatives.match': 'roll_number is required' }),
    name: Joi.string().required(),
    section: Joi.string().required()
      .messages({ 'any.required': 'section is required' }),
    email: Joi.string().trim().allow('', null).pattern(/^[^\s@]+@[^\s@]+$/)
      .messages({ 'string.pattern.base': 'email is not valid' }),
  }).messages({ 'array.min': 'students must be a non-empty array', 'array.base': 'students must be a non-empty array' }),
}).unknown(true);

const router = Router();

router.post('/students/bulk', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = bulkCreateSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const semesterId = value.semester_id as number | undefined;

  if (semesterId !== undefined) {
    const exists = await db.getRepository(SemesterEntity).existsBy({ id: semesterId });
    if (!exists) return createReply(res, 400, { error: `Semester ${semesterId} not found` });
  }

  const resolvedSemesterId = semesterId ?? (await getActiveSemester(db))?.id;

  if (resolvedSemesterId === undefined) {
    return createReply(res, 404, { error: 'No active semester' });
  }

  const students: { roll_number: string | number; name: string; section: string; email?: string | null }[] = value.students;
  const rows = students.map((s) => ({
    roll_number: String(s.roll_number),
    name: s.name,
    email: s.email ? s.email.trim() : null,
    section: s.section as Section,
  }));

  const sectionNames = [...new Set(rows.map((r) => r.section))];
  const sections = await db.getRepository(SectionEntity).find({ where: { semester_id: resolvedSemesterId, name: In(sectionNames) } });
  const sectionByName = new Map(sections.map((s) => [s.name, s]));
  const missingSection = sectionNames.find((name) => !sectionByName.has(name));

  if (missingSection) {
    return createReply(res, 400, { error: `Section ${missingSection} does not exist for this semester` });
  }

  const repo = db.getRepository(StudentEntity);
  const rollNumbers = rows.map((r) => r.roll_number);

  const existingBefore = await repo.find({ where: { roll_number: In(rollNumbers) }, select: { roll_number: true } });
  const existingRollNumbers = new Set(existingBefore.map((r) => r.roll_number));

  await repo.createQueryBuilder().insert().values(rows).orIgnore().execute();

  const afterInsert = await repo.find({ where: { roll_number: In(rollNumbers) } });
  const newlyInserted = afterInsert.filter((s) => !existingRollNumbers.has(s.roll_number));

  const sectionByRollNumber = new Map<string, string>();
  for (const row of rows) {
    if (!sectionByRollNumber.has(row.roll_number)) sectionByRollNumber.set(row.roll_number, row.section);
  }

  if (newlyInserted.length > 0) {
    await db.getRepository(EnrollmentEntity).insert(
      newlyInserted.map((s) => ({
        student_id: s.id,
        semester_id: resolvedSemesterId,
        section_id: sectionByName.get(sectionByRollNumber.get(s.roll_number)!)!.id,
      })),
    );
  }

  const inserted = newlyInserted.length;

  return createReply(res, 201, { data: { inserted, skipped: students.length - inserted } });
});
export default router;
