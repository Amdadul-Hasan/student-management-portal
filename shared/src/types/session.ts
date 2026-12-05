import type { Section } from '../util/sections';

export type SessionStatus = 'active' | 'closed';

// Row of the sessions table.
export interface Session {
  id: number;
  section: Section;
  // Optional label chosen when the session starts.
  name: string | null;
  max_marks: number;
  status: SessionStatus;
  started_at: string;
  closed_at: string | null;
  // UTC 'YYYY-MM-DD HH:MM:SS'; null means open until closed by hand.
  expires_at: string | null;
}

// Body of POST /sessions.
export interface SessionInput {
  section: Section;
  name?: string;
  max_marks: number;
  // ISO 8601 instant in the future.
  expires_at?: string;
}

// POST /sessions (201)
export interface CreateSessionResult {
  id: number;
  section: Section;
  name: string | null;
  max_marks: number;
  status: 'active';
  expires_at: string | null;
}

// GET /sessions item.
export interface SessionListItem extends Session {
  present_count: number;
  total_students: number;
}

// GET /sessions/:id. present/absent are roll numbers.
export interface SessionDetail extends Session {
  present: string[];
  absent: string[];
}
