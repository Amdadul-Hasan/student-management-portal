import { Router } from 'express';
import { createReply } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AssignmentEntity, SemesterEntity } from '../../schemas';
import { getActiveSemester } from '../../util/semester';
import { createAssignmentSchema } from './schema';

const router = Router();

router.post('/assignments', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = createAssignmentSchema.validate(req.body ?? {}, {
    abortEarly: true,
    convert: false,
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

  const assignments = db.getRepository(AssignmentEntity);
  const result = await assignments.insert({
    semester_id: resolvedSemesterId,
    title: value.title.trim(),
    description: value.description ?? '',
    due_at: new Date(value.due_at).toISOString(),
    max_marks: value.max_marks,
    is_team: value.is_team,
    submission_type: value.submission_type,
  });
  const id: number = result.identifiers[0].id;
  const row = await assignments.findOneByOrFail({ id });

  return createReply(res, 201, { data: row });
});

export default router;
