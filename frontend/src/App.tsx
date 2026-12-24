import React, { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { Role } from 'portal-shared';
import { api } from './api';
import AttendancePage from './pages/AttendancePage';
import ExamPage from './pages/ExamPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SessionsPage from './pages/SessionsPage';
import StudentsPage from './pages/StudentsPage';
import SemestersPage from './pages/SemestersPage';
import ExamsPage from './pages/ExamsPage';
import ExamSubmissionsPage from './pages/ExamSubmissionsPage';
import AssignmentsPage from './pages/AssignmentsPage';
import ExamAnalysisPage from './pages/ExamAnalysisPage';
import Nav from './components/Nav';
import StudentAssignmentsPage from './pages/StudentAssignmentsPage';
import StudentAssignmentDetailPage from './pages/StudentAssignmentDetailPage';

function ProtectedRoute({ role, children }: { role: Role | null | undefined; children: ReactNode }) {
  if (role === undefined) return <p>Loading...</p>;

  if (role !== 'admin') return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  const [role, setRole] = useState<Role | null | undefined>(undefined);

  useEffect(() => {
    api.me().then((d) => setRole(d.role)).catch(() => setRole(null));
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/me/assignments" element={<><Nav /><StudentAssignmentsPage /></>} />
        <Route path="/me/assignments/:id" element={<><Nav /><StudentAssignmentDetailPage /></>} />
        <Route path="/exam/:token" element={<ExamPage />} />
        <Route path="/login" element={<LoginPage onLogin={() => setRole('admin')} />} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute role={role}><Nav /><DashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/sessions"
          element={<ProtectedRoute role={role}><Nav /><SessionsPage /></ProtectedRoute>}
        />
        <Route
          path="/students"
          element={<ProtectedRoute role={role}><Nav /><StudentsPage /></ProtectedRoute>}
        />
        <Route
          path="/semesters"
          element={<ProtectedRoute role={role}><Nav /><SemestersPage /></ProtectedRoute>}
        />
        <Route
          path="/exams"
          element={<ProtectedRoute role={role}><Nav /><ExamsPage /></ProtectedRoute>}
        />
        <Route
          path="/exams/:id/submissions"
          element={<ProtectedRoute role={role}><Nav /><ExamSubmissionsPage /></ProtectedRoute>}
        />
        <Route
          path="/assignments"
          element={<ProtectedRoute role={role}><Nav /><AssignmentsPage /></ProtectedRoute>}
          />
          <Route
          path="/exams/:id/analysis"
          element={<ProtectedRoute role={role}><Nav /><ExamAnalysisPage /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
