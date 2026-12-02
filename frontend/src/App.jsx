import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { api } from './api';
import AttendancePage from './pages/AttendancePage';
import ExamPage from './pages/ExamPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SessionsPage from './pages/SessionsPage';
import StudentsPage from './pages/StudentsPage';
import ExamsPage from './pages/ExamsPage';
import Nav from './components/Nav';

function ProtectedRoute({ isAdmin, children }) {
  if (isAdmin === null) return <p>Loading...</p>;
  if (!isAdmin) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [isAdmin, setIsAdmin] = useState(null);

  useEffect(() => {
    api.me().then((d) => setIsAdmin(d.isAdmin)).catch(() => setIsAdmin(false));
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
          path="/exams"
          element={<ProtectedRoute isAdmin={isAdmin}><Nav /><ExamsPage /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
