import Joi from 'joi';
import { Router } from 'express';
import { SECTIONS, createReply, type CreateSessionResult, type Section, type SessionInput } from 'portal-shared';
import { requireAdmin } from '../../middleware/auth';
import { SessionEntity } from '../../schemas';
import { findActiveSession } from '../../util/active-session';

const bodySchema = Joi.object<SessionInput>({
  section: Joi.string().valid(...SECTIONS).required(),
  name: Joi.string().trim().max(100).allow(''),
  max_marks: Joi.number().positive().required(),
  expires_at: Joi.date().iso().greater('now'),
});

const router = Router();

router.post('/sessions', requireAdmin, async (req, res) => {
  const { db } = req.app.locals;
  const { error, value } = bodySchema.validate(req.body ?? {}, { abortEarly: true });

  if (error) return createReply(res, 400, { error: error.details[0].message });

  const sessions = db.getRepository(SessionEntity);

  if (await findActiveSession(db)) {
    return createReply(res, 409, { error: 'A session is already active. Close it before starting a new one.' });
  }

  // Stored like CURRENT_TIMESTAMP ('YYYY-MM-DD HH:MM:SS', UTC) so SQL can compare the two.
  const expiresAt: string | null = value.expires_at
    ? new Date(value.expires_at).toISOString().slice(0, 19).replace('T', ' ')
    : null;
  const name: string | null = value.name || null;
  const result = await sessions.insert({ section: value.section, name, max_marks: value.max_marks, status: 'active', expires_at: expiresAt });
  const id: number = result.identifiers[0].id;
  const data: CreateSessionResult = { id, section: value.section as Section, name, max_marks: value.max_marks, status: 'active', expires_at: expiresAt };

  return createReply(res, 201, { data });
});

export default router;
