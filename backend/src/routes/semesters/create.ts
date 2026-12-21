import Joi from 'joi';
import { Router } from 'express';
import { createReply, type Semester } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { SemesterEntity } from '../../schemas';

const createSemesterSchema = Joi.object({
  term: Joi.string().valid('Fall', 'Spring').required(),
  year: Joi.number().integer().min(2000).max(2100).required(),
});

const router = Router();

router.post('/semesters', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = createSemesterSchema.validate(req.body ?? {}, {
    abortEarly: true,
    errors: { wrap: { label: false } },
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const { term, year } = value;
  const semesters = db.getRepository(SemesterEntity);

  try {
    const result = await semesters.insert({ term, year });
    const semester: Semester = await semesters.findOneByOrFail({ id: result.identifiers[0].id });

    return createReply(res, 201, { data: semester });
  } catch (err: unknown) {
    if (err instanceof Error && 'code' in err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return createReply(res, 409, { error: `${term} ${year} already exists` });
    }

    throw err;
  }
});

export default router;
