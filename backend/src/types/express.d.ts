import type { AuthUser, Role } from 'portal-shared';

declare global {
  namespace Express {
    interface Request {
      user: AuthUser;
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    role?: Role;
    user_id?: number;
    student_id?: number;
    oauth_state?: string;
  }
}
