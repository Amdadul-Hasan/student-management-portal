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

export const requireSignedIn: RequestHandler = (req, res, next) => {
  if (req.user.role === null) {
    createReply(res, 401, { error: 'Not authenticated' });
    return;
  }

  next();
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user.role === 'admin') return next();
  createReply(res, 401, { error: 'Not authenticated' });
};

export const requireStudent: RequestHandler = async (req, res, next) => {
  if (req.user.role === null) {
    createReply(res, 401, { error: 'Not authenticated' });
    return;
  }

  if (req.user.role !== 'student') {
    createReply(res, 403, { error: 'Students only' });
    return;
  }

  const db = req.app.locals.db;
  const sessionStudentId = req.session?.student_id;

  if (typeof sessionStudentId === 'number') {
    const exists = await db.query(
      'SELECT id FROM students WHERE id = ?',
      [sessionStudentId],
    );

    if (exists.length > 0) {
      req.user.student_id = sessionStudentId;
      next();
      return;
    }
  }

  if (typeof req.user.user_id === 'number') {
    try {
      const users = await db.query(
        'SELECT student_id FROM users WHERE id = ?',
        [req.user.user_id],
      );

      if (users.length > 0 && typeof users[0].student_id === 'number') {
        const studentId = Number(users[0].student_id);
        const exists = await db.query(
          'SELECT id FROM students WHERE id = ?',
          [studentId],
        );

        if (exists.length > 0) {
          req.user.student_id = studentId;
          next();
          return;
        }
      }
    } catch {
      // The users table is not present in databases predating student accounts.
    }
  }

  createReply(res, 403, { error: 'Link your roll number first' });
};
