import type { RequestHandler } from 'express';
import { createReply } from 'portal-shared';
import { UserEntity } from '../schemas';

export const authenticate: RequestHandler = (req, _res, next) => {
  const role = req.session?.role;
  const userId = req.session?.user_id;

  req.user = {
    role: role === 'admin' || role === 'student' ? role : null,
    user_id: typeof userId === 'number' ? userId : null,
  };
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user.role === 'admin') return next();
  createReply(res, 401, { error: 'Not authenticated' });
};

export const requireStudent: RequestHandler = async (req, res, next) => {
  if (req.user.role === 'admin') {
    return createReply(res, 403, { error: 'Student access required' });
  }

  if (req.user.role !== 'student' || typeof req.user.user_id !== 'number') {
    return createReply(res, 401, { error: 'Not authenticated' });
  }

  const user = await req.app.locals.db.getRepository(UserEntity).findOneBy({ id: req.user.user_id });

  if (!user || user.student_id === null) {
    return createReply(res, 403, { error: 'Student account is not linked' });
  }

  req.user.student_id = user.student_id;
  return next();
};
