import { Router } from 'express';
import Joi from 'joi';
import { checkLateness, createReply, type AssignmentSubmission } from 'portal-shared';
import { AssignmentEntity, AssignmentSubmissionEntity } from '../../schemas';
import { requireStudent } from '../../middleware/auth';

const bodySchema = Joi.object({
  url: Joi.string().required().max(2048).messages({
    'any.required': 'url is required',
    'string.empty': 'url is required',
  }),
}).unknown(true);

const router = Router();

router.post('/assignments/:id/submission', requireStudent, async (req, res) => {
  const { db } = req.app.locals;
  const studentId = req.user.student_id;
  const assignmentId = Number(req.params.id);

  if (!Number.isInteger(assignmentId)) {
    return createReply(res, 404, { error: 'Assignment not found' });
  }

  const assignment = await db.getRepository(AssignmentEntity).findOneBy({ id: assignmentId });

  if (!assignment) return createReply(res, 404, { error: 'Assignment not found' });

  const activeSemester = await db.query(
    'SELECT id FROM semesters WHERE is_active = 1 LIMIT 1',
  );

  if (activeSemester.length === 0 || assignment.semester_id !== Number(activeSemester[0].id)) {
    return createReply(res, 404, { error: 'Assignment not found' });
  }

  if (assignment.is_team) {
    return createReply(res, 400, { error: 'This is a team assignment' });
  }

  if (assignment.submission_type === 'file') {
    return createReply(res, 400, { error: 'This is a team assignment' });
  }

  const { error, value } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  let url: URL;

  try {
    url = new URL(value.url);
  } catch {
    return createReply(res, 400, { error: 'url must be a valid https URL' });
  }

  if (url.protocol !== 'https:' || value.url.length > 2048) {
    return createReply(res, 400, { error: 'url must be a valid https URL' });
  }

  const submittedAt = new Date().toISOString();
  const policy = checkLateness(assignment.due_at, submittedAt, {
    late_penalty_percent_per_day: assignment.late_penalty_percent_per_day,
    hard_cutoff_at: assignment.hard_cutoff_at,
  });

  if (!policy.allowed) {
    return createReply(res, 403, { error: 'Submissions are closed for this assignment' });
  }

  const submissions = db.getRepository(AssignmentSubmissionEntity);
  const existing = await submissions.findOneBy({
    assignment_id: assignment.id,
    student_id: studentId!,
  });

  if (existing) {
    if (existing.marks !== null) {
      return createReply(res, 409, { error: 'This submission is locked' });
    }

    const dueTime = Date.parse(assignment.due_at);
    const submittedTime = Date.parse(existing.submitted_at);

    if (submittedTime > dueTime) {
      return createReply(res, 409, { error: 'This submission is locked' });
    }

    await submissions.update(existing.id, {
      url: value.url,
      submitted_at: submittedAt,
      penalty_percent: policy.penalty_percent,
      marks: null,
      feedback: null,
    });

    const updated = await submissions.findOneByOrFail({ id: existing.id });
    const data = updated as unknown as AssignmentSubmission;

    return createReply(res, 200, { data });
  }

  try {
    const result = await submissions.insert({
      assignment_id: assignment.id,
      student_id: studentId!,
      team_id: null,
      url: value.url,
      file_path: null,
      submitted_at: submittedAt,
      penalty_percent: policy.penalty_percent,
      marks: null,
      feedback: null,
    });

    const created = await submissions.findOneByOrFail({ id: result.identifiers[0].id });
    const data = created as unknown as AssignmentSubmission;

    return createReply(res, 201, { data });
  } catch (err) {
    if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return createReply(res, 409, { error: 'This submission is locked' });
    }

    throw err;
  }
});

export default router;
