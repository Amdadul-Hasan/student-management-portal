import type { Section } from '../util/sections';

// GET /dashboard item.
export interface DashboardRow {
  roll_number: string;
  name: string;
  section: Section;
  sessions_present: number;
  sessions_total: number;
  attendance_pct: number;
  total_score: number;
  total_possible: number;
}

export interface LowAttendanceRow {
  student_id: number;
  roll_number: string;
  name: string;
  section: Section;
  percentage: number;
}

export interface DashboardData {
  rows: DashboardRow[];
  low_attendance: LowAttendanceRow[];
}
