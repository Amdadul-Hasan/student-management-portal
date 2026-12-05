import type { Section } from '../util/sections';

export type SessionStatus = 'active' | 'closed';

// Row of the sessions table.
export interface Session {
  id: number;
  section: Section;
  max_marks: number;
  status: SessionStatus;
  started_at: string;
  closed_at: string | null;
}

// Body of POST /sessions.
export interface SessionInput {
  section: Section;
  max_marks: number;
}

// POST /sessions (201)
export interface CreateSessionResult {
  id: number;
  section: Section;
  max_marks: number;
  status: 'active';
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
