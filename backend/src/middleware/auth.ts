import type { RequestHandler } from 'express';
import { createReply } from 'portal-shared';

// App-wide, mounted right after the session middleware: req.user is always defined.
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
