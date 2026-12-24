import type { Section } from '../util/sections';

export type Role = 'admin' | 'student';

export interface AuthUser {
  role: Role | null;
  user_id: number | null;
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

export type MeResponse = AuthUser;
