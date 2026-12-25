import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Student } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { StudentEntity, EnrollmentEntity, SectionEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';

const querySchema = Joi.object({
  semester_id: Joi.number().integer().min(1).messages({
    'number.base': 'semester_id must be a positive integer',
    'number.integer': 'semester_id must be a positive integer',
    'number.min': 'semester_id must be a positive integer',
  }),
  section: Joi.string(),
}).unknown(true);

const router = Router();

router.get('/students', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = querySchema.validate(req.query ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const semesterId = (value.semester_id as number | undefined) ?? (await getActiveSemester(db))?.id;

  if (semesterId === undefined) {
    return createReply(res, 404, { error: 'No active semester' });
  }

  const qb = db
    .getRepository(StudentEntity)
    .createQueryBuilder('student')
    .innerJoin(EnrollmentEntity, 'enrollment', 'enrollment.student_id = student.id AND enrollment.semester_id = :semesterId', {
      semesterId,
    })
    .innerJoin(SectionEntity, 'section', 'section.id = enrollment.section_id')
    .select('student.id', 'id')
    .addSelect('student.roll_number', 'roll_number')
    .addSelect('student.name', 'name')
    .addSelect('student.email', 'email')
    .addSelect('section.name', 'section')
    .orderBy('section.name', 'ASC')
    .addOrderBy('student.roll_number', 'ASC');

  if (value.section) {
    qb.andWhere('section.name = :section', { section: value.section as string });
  }

  const rows = await qb.getRawMany<Student>();

  return createReply(res, 200, { data: rows });
});

export default router;
