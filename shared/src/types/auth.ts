import type { Section } from '../util/sections';

export interface AuthUser {
  is_admin: boolean;
  role?: 'student';
  user_id?: number;
  student_id?: number;
  student?: {
    roll_number: string;
    name: string;
    section: Section;
  } | null;
}

export interface LoginInput {
  username: string;
  password: string;
}

// GET /api/me
export type MeResponse = AuthUser;
