import type {
  ApiResponse,
  Assignment,
  AssignmentInput,
  AssignmentUpdateInput,
  AttendanceStatus,
  BulkCreateStudentsResult,
  CreateExamResult,
  CreateSessionResult,
  DashboardData,
  DashboardRow,
  DeleteAssignmentResult,
  DeleteStudentResult,
  Exam,
  ExamAnalysis,
  ExamUpdateInput,
  UpdateExamResult,
  ExamListItem,
  ExamPublic,
  ExamSubmissionRow,
  MarkAttendanceResult,
  MeResponse,
  MyAttendanceResponse,
  OkResult,
  Question,
  Section,
  Semester,
  SessionDetail,
  SessionListItem,
  Student,
  StudentInput,
  StudentUpdateInput,
  SubmittedAnswer,
  StartExamResult,
  SubmitExamResult,
  Term,
  AssignmentSubmission,
  StudentAssignment,
} from 'portal-shared';

const BASE = '/api';

interface RequestOptions {
  method?: string;
  body?: unknown;
}

interface RequestError extends Error {
  status: number;
}

// Every response is wrapped in { success, data, error }. Return data, throw error.
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    method: options.method || 'GET',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const body: ApiResponse<T> | null = await res.json().catch(() => null);
  if (!body || !body.success) {
    const error = new Error(body?.error || `Request failed (${res.status})`) as RequestError;
    error.status = res.status;
    throw error;
  }
  return body.data;
}

const sectionQuery = (section?: Section) => (section ? `?section=${encodeURIComponent(section)}` : '');

export const api = {
  login: (username: string, password: string) =>
    request<OkResult>('/login', { method: 'POST', body: { username, password } }),
  logout: () => request<OkResult>('/logout', { method: 'POST' }),
  me: () => request<MeResponse>('/me'),

  getSemesters: () => request<Semester[]>('/semesters'),
  createSemester: (term: Term, year: number) =>
    request<Semester>('/semesters', { method: 'POST', body: { term, year } }),
  activateSemester: (id: number) => request<OkResult>(`/semesters/${id}/activate`, { method: 'PATCH' }),
  archiveSemester: (id: number) => request<OkResult>(`/semesters/${id}/archive`, { method: 'PATCH' }),

  attendanceStatus: () => request<AttendanceStatus>('/attendance/status'),
  markAttendance: () =>
    request<MarkAttendanceResult>('/attendance/mark', { method: 'POST' }),
  myAttendance: () => request<MyAttendanceResponse>('/me/attendance'),

  getExamPublic: (token: string) => request<ExamPublic>(`/exams/${token}`),
  startExam: (token: string, roll_number: string) =>
    request<StartExamResult>(`/exams/${token}/start`, { method: 'POST', body: { roll_number } }),
  // answers has null for unanswered questions; the backend validates them.
  submitExam: (token: string, roll_number: string, answers: SubmittedAnswer[]) =>
    request<SubmitExamResult>(`/exams/${token}/submit`, { method: 'POST', body: { roll_number, answers } }),

  getStudents: (section?: Section) => request<Student[]>(`/students${sectionQuery(section)}`),
  addStudent: (student: StudentInput) => request<Student>('/students', { method: 'POST', body: student }),
  updateStudent: (id: number, student: StudentUpdateInput) =>
    request<Student>(`/students/${id}`, { method: 'PUT', body: student }),
  deleteStudent: (id: number) => request<DeleteStudentResult>(`/students/${id}`, { method: 'DELETE' }),
  bulkAddStudents: (students: StudentInput[]) =>
    request<BulkCreateStudentsResult>('/students/bulk', { method: 'POST', body: { students } }),

  getAssignments: (semester_id?: number) =>
    request<Assignment[]>(`/assignments${semester_id === undefined ? '' : `?semester_id=${semester_id}`}`),
  createAssignment: (assignment: AssignmentInput) =>
    request<Assignment>('/assignments', { method: 'POST', body: assignment }),
  updateAssignment: (id: number, assignment: AssignmentUpdateInput) =>
    request<Assignment>(`/assignments/${id}`, { method: 'PUT', body: assignment }),
  deleteAssignment: (id: number) =>
    request<DeleteAssignmentResult>(`/assignments/${id}`, { method: 'DELETE' }),

  startSession: (section: Section, max_marks: number, expires_at?: string, name?: string) =>
    request<CreateSessionResult>('/sessions', { method: 'POST', body: { section, name, max_marks, expires_at } }),
  closeSession: (id: number) => request<OkResult>(`/sessions/${id}/close`, { method: 'PATCH' }),
  getSessions: () => request<SessionListItem[]>('/sessions'),
  getSession: (id: number) => request<SessionDetail>(`/sessions/${id}`),

  createExam: (title: string, questions: Question[], starts_at: string, ends_at: string, story: string | null) =>
    request<CreateExamResult>('/exams', { method: 'POST', body: { title, questions, starts_at, ends_at, story } }),
  getExam: (id: number) => request<Exam>(`/exams/${id}/detail`),
  updateExam: (id: number, body: ExamUpdateInput) =>
    request<UpdateExamResult>(`/exams/${id}`, { method: 'PUT', body }),
  getExams: () => request<ExamListItem[]>('/exams'),
  getExamSubmissions: (id: number) => request<ExamSubmissionRow[]>(`/exams/${id}/submissions`),
  getExamAnalysis: (id: number) => request<ExamAnalysis>(`/exams/${id}/analysis`),

  getDashboard: (section?: Section) => request<DashboardData>(`/dashboard${sectionQuery(section)}`),
  getStudentAssignments: () => request<StudentAssignment[]>('/me/assignments'),
  getStudentAssignment: (id: number) => request<StudentAssignment>(`/me/assignments/${id}`),
  submitAssignmentLink: (id: number, url: string) =>
    request<AssignmentSubmission>(`/assignments/${id}/submission`, { method: 'POST', body: { url } }),
};
