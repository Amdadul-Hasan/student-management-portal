import type { RequestHandler } from 'express';
import { createReply } from 'portal-shared';

// App-wide, mounted right after the session middleware: req.user is always defined.
export const authenticate: RequestHandler = (req, _res, next) => {
  req.user = { is_admin: Boolean(req.session?.is_admin) };
  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user.is_admin) return next();
  createReply(res, 401, { error: 'Not authenticated' });
};
