import { Router } from 'express';
import { createReply } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { AssignmentEntity } from '../../schemas';
import { toId } from '../../util/id';
import { updateAssignmentSchema } from './schema';

const router = Router();

router.put('/assignments/:id', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = updateAssignmentSchema.validate(req.body ?? {}, {
    abortEarly: true,
    convert: false,
  });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const id = toId(req.params.id);
  const assignments = db.getRepository(AssignmentEntity);
  const { affected } = await assignments.update({ id }, {
    title: value.title.trim(),
    ...(value.description !== undefined && { description: value.description }),
    due_at: new Date(value.due_at).toISOString(),
    max_marks: value.max_marks,
    is_team: value.is_team,
    submission_type: value.submission_type,
  });

  if (affected === 0) return createReply(res, 404, { error: 'Assignment not found' });

  const row = await assignments.findOneByOrFail({ id });

  return createReply(res, 200, { data: row });
});

export default router;
