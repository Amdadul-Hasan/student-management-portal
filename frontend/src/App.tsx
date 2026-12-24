import React, { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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

function ProtectedRoute({ isAdmin, children }: { isAdmin: boolean | null; children: ReactNode }) {
  if (isAdmin === null) return <p>Loading...</p>;
  if (!isAdmin) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    api.me().then((d) => setIsAdmin(d.is_admin)).catch(() => setIsAdmin(false));
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/exam/:token" element={<ExamPage />} />
        <Route path="/login" element={<LoginPage onLogin={() => setIsAdmin(true)} />} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><DashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/sessions"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><SessionsPage /></ProtectedRoute>}
        />
        <Route
          path="/students"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><StudentsPage /></ProtectedRoute>}
        />
        <Route
          path="/semesters"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><SemestersPage /></ProtectedRoute>}
        />
        <Route
          path="/exams"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><ExamsPage /></ProtectedRoute>}
        />
        <Route
          path="/exams/:id/submissions"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><ExamSubmissionsPage /></ProtectedRoute>}
        />
        <Route
          path="/assignments"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><AssignmentsPage /></ProtectedRoute>}
          />
          <Route
          path="/exams/:id/analysis"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><ExamAnalysisPage /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
