import { Router } from 'express';
import { createReply, type StudentAssignment } from 'portal-shared';
import { AssignmentEntity, AssignmentSubmissionEntity } from '../../schemas';
import { requireStudent } from '../../middleware/auth';

const router = Router();

async function getStudentSemesterId(req: Parameters<typeof requireStudent>[0]): Promise<number | null> {
  const active = await req.app.locals.db.query(
    'SELECT id FROM semesters WHERE is_active = 1 LIMIT 1',
  );

  return active.length > 0 ? Number(active[0].id) : null;
}

router.get('/me/assignments', requireStudent, async (req, res) => {
  const semesterId = await getStudentSemesterId(req);

  if (semesterId === null) return createReply(res, 200, { data: [] });

  const assignments = await req.app.locals.db.getRepository(AssignmentEntity).find({
    where: { semester_id: semesterId },
    order: { due_at: 'ASC' },
  });

  const submissionRepo = req.app.locals.db.getRepository(AssignmentSubmissionEntity);
  const data: StudentAssignment[] = [];

  for (const assignment of assignments) {
    const submission = await submissionRepo.findOneBy({
      assignment_id: assignment.id,
      student_id: req.user.student_id!,
    });

    data.push({ ...assignment, submission: submission as StudentAssignment['submission'] });
  }

  return createReply(res, 200, { data });
});

router.get('/me/assignments/:id', requireStudent, async (req, res) => {
  const semesterId = await getStudentSemesterId(req);
  const id = Number(req.params.id);
  const assignment = await req.app.locals.db.getRepository(AssignmentEntity).findOneBy({
    id,
    semester_id: semesterId ?? -1,
  });

  if (!assignment) return createReply(res, 404, { error: 'Assignment not found' });

  const submission = await req.app.locals.db.getRepository(AssignmentSubmissionEntity).findOneBy({
    assignment_id: assignment.id,
    student_id: req.user.student_id!,
  });

  return createReply(res, 200, { data: { ...assignment, submission } });
});

export default router;
