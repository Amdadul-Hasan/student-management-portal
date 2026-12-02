const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    method: options.method || 'GET',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (username, password) => request('/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),

  attendanceStatus: () => request('/attendance/status'),
  markAttendance: (roll_number) => request('/attendance/mark', { method: 'POST', body: { roll_number } }),

  getExamPublic: (token) => request(`/exams/${token}`),
  submitExam: (token, roll_number, answers) => request(`/exams/${token}/submit`, { method: 'POST', body: { roll_number, answers } }),

  getStudents: (section) => request(`/students${section ? `?section=${encodeURIComponent(section)}` : ''}`),
  addStudent: (student) => request('/students', { method: 'POST', body: student }),
  bulkAddStudents: (students) => request('/students/bulk', { method: 'POST', body: { students } }),

  startSession: (section, max_marks) => request('/sessions', { method: 'POST', body: { section, max_marks } }),
  closeSession: (id) => request(`/sessions/${id}/close`, { method: 'PATCH' }),
  getSessions: () => request('/sessions'),
  getSession: (id) => request(`/sessions/${id}`),

  createExam: (title, questions) => request('/exams', { method: 'POST', body: { title, questions } }),
  getExams: () => request('/exams'),
  getExamSubmissions: (id) => request(`/exams/${id}/submissions`),

  getDashboard: (section) => request(`/dashboard${section ? `?section=${encodeURIComponent(section)}` : ''}`),
};
