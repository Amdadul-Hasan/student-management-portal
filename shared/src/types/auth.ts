export interface AuthUser {
  is_admin: boolean;
}

export interface LoginInput {
  username: string;
  password: string;
}

// GET /api/me
export type MeResponse = AuthUser;
