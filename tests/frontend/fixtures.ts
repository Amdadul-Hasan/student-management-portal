import type {
  AttendanceStatus, DashboardRow, ExamListItem, ExamPublic, ExamSubmissionRow, SessionListItem, Student,
} from 'portal-shared';

type Active = Extract<AttendanceStatus, { active: true }>;
type Inactive = Extract<AttendanceStatus, { active: false }>;

export const makeStudent = (o: Partial<Student> = {}): Student => ({
  id: 1, roll_number: '1001', name: 'Test Student 1', email: 'student1@example.com', section: 'A1', ...o,
});

export const makeSession = (o: Partial<SessionListItem> = {}): SessionListItem => ({
  id: 1, section: 'A1', name: 'Test Session', max_marks: 5, status: 'closed',
  started_at: '2026-01-15 09:00:00', closed_at: '2026-01-15 10:00:00', expires_at: null,
  present_count: 1, total_students: 2, ...o,
});

export const makeDashboardRow = (o: Partial<DashboardRow> = {}): DashboardRow => ({
  roll_number: '1001', name: 'Test Student 1', section: 'A1', sessions_present: 1, sessions_total: 2,
  attendance_pct: 50, total_score: 5, total_possible: 10, ...o,
});

export const makeExamListItem = (o: Partial<ExamListItem> = {}): ExamListItem => ({
  id: 1, title: 'Test Exam', starts_at: '2026-01-15T09:00:00.000Z', ends_at: '2026-01-15T10:00:00.000Z',
  share_token: 'test-token', created_at: '2026-01-10 09:00:00', submission_count: 0, ...o,
});

export const makeExamPublic = (o: Partial<ExamPublic> = {}): ExamPublic => ({
  title: 'Test Exam',
  questions: [{ type: 'single', question: 'Test question?', options: ['Yes', 'No'], marks: 1 }],
  starts_at: '2026-01-15T09:00:00.000Z', ends_at: '2026-01-15T10:00:00.000Z', story: null, ...o,
});

export const makeExamSubmissionRow = (o: Partial<ExamSubmissionRow> = {}): ExamSubmissionRow => ({
  roll_number: '1001', name: 'Test Student 1', score: 1, submitted_at: '2026-01-15 09:30:00', ...o,
});

export const makeActiveAttendance = (o: Partial<Active> = {}): Active => ({
  active: true, section: 'A1', max_marks: 5, started_at: '2026-01-15 09:00:00', expires_at: null,
  present_count: 0, total_students: 2, ...o,
});

export const makeInactiveAttendance = (o: Partial<Inactive> = {}): Inactive => ({ active: false, ...o });