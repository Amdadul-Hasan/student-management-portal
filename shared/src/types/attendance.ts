import type { Section } from '../util/sections';

// Row of the attendance table.
export interface Attendance {
  id: number;
  session_id: number;
  student_id: number;
  marked_at: string;
}

// GET /attendance/status
export type AttendanceStatus =
  | { active: false }
  | {
      active: true;
      section: Section;
      max_marks: number;
      started_at: string;
      expires_at: string | null;
      present_count: number;
      total_students: number;
    };

// Body of POST /attendance/mark.
export interface MarkAttendanceInput {
  roll_number: string;
}

// POST /attendance/mark
export interface MarkAttendanceResult {
  ok: true;
  roll_number: string;
}
