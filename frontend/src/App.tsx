import React, { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { api } from './api';
import AttendancePage from './pages/AttendancePage';
import ExamPage from './pages/ExamPage';
import LoginPage from './pages/LoginPage';
import OnboardingPage from './pages/OnboardingPage';
import MyAttendancePage from './pages/MyAttendancePage';
import DashboardPage from './pages/DashboardPage';
import SessionsPage from './pages/SessionsPage';
import StudentsPage from './pages/StudentsPage';
import ExamsPage from './pages/ExamsPage';
import ExamSubmissionsPage from './pages/ExamSubmissionsPage';
import Nav from './components/Nav';
import type { MeResponse } from 'portal-shared';

function ProtectedRoute({ me, children }: { me: MeResponse | null; children: ReactNode }) {
  if (me === null) return <p>Loading...</p>;
  if (!me.is_admin) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function StudentRoute({ me, children }: { me: MeResponse | null; children: ReactNode }) {
  if (me === null) return <p>Loading...</p>;
  if (me.role !== 'student') return <Navigate to="/login" replace />;
  if (!me.student) return <Navigate to="/onboarding" replace />;
  return <><Nav student />{children}</>;
}

export default function App() {
  const [me, setMe] = useState<MeResponse | null>(null);

  useEffect(() => {
    api.me().then(setMe).catch(() => setMe({ is_admin: false }));
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/attendance" element={<StudentRoute me={me}><AttendancePage /></StudentRoute>} />
        <Route path="/my-attendance" element={<StudentRoute me={me}><MyAttendancePage /></StudentRoute>} />
        <Route
          path="/onboarding"
          element={me === null
            ? <p>Loading...</p>
            : me.role === 'student' && !me.student
              ? <><Nav student /><OnboardingPage /></>
              : <Navigate to={me.is_admin ? '/dashboard' : '/login'} replace />}
        />
        <Route path="/exam/:token" element={<ExamPage />} />
        <Route path="/login" element={<LoginPage onLogin={() => setMe({ is_admin: true })} />} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute me={me}><Nav /><DashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/sessions"
          element={<ProtectedRoute me={me}><Nav /><SessionsPage /></ProtectedRoute>}
        />
        <Route
          path="/students"
          element={<ProtectedRoute me={me}><Nav /><StudentsPage /></ProtectedRoute>}
        />
        <Route
          path="/exams"
          element={<ProtectedRoute me={me}><Nav /><ExamsPage /></ProtectedRoute>}
        />
        <Route
          path="/exams/:id/submissions"
          element={<ProtectedRoute me={me}><Nav /><ExamSubmissionsPage /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
