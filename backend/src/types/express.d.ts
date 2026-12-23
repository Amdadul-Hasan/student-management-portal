import type { AuthUser } from 'portal-shared';

declare global {
  namespace Express {
    interface Request {
      user: AuthUser;
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    is_admin?: boolean;
    role?: 'student';
    user_id?: number;
  }
}
