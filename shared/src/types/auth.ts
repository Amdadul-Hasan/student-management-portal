export type Role = 'admin' | 'student';

export interface AuthUser {
  role: Role | null;
  user_id: number | null;
}

export interface LoginInput {
  username: string;
  password: string;
}

// GET /api/me
export type MeResponse = AuthUser;
