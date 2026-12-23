import type { RequestHandler } from 'express';
import { createReply } from 'portal-shared';
import { UserEntity } from '../schemas';

// App-wide, mounted right after the session middleware: req.user is always defined.
export const authenticate: RequestHandler = (req, _res, next) => {
  const isAdmin = Boolean(req.session?.is_admin);
  req.user = {
    is_admin: isAdmin,
    ...(!isAdmin && req.session?.role === 'student' && typeof req.session.user_id === 'number'
      ? { role: 'student', user_id: req.session.user_id }
      : {}),
  };
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user.is_admin) return next();
  createReply(res, 401, { error: 'Not authenticated' });
};

export const requireStudent: RequestHandler = async (req, res, next) => {
  if (req.user.is_admin) {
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
