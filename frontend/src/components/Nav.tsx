import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { api } from '../api';

export default function Nav({ student = false }: { student?: boolean }) {
  const [theme, setTheme] = useState<string | undefined>(document.documentElement.dataset.theme);
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    localStorage.theme = next;
    setTheme(next);
  };

  return (
    <nav className="nav">
      <div className="nav-brand">CSE 3100</div>
      {student ? (
        <>
          <NavLink to="/attendance">Attendance</NavLink>
          <NavLink to="/my-attendance">My attendance</NavLink>
          <NavLink to="/me/assignments">My Assignments</NavLink>
        </>
      ) : (
        <>
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/sessions">Sessions</NavLink>
          <NavLink to="/students">Students</NavLink>
          <NavLink to="/semesters">Semesters</NavLink>
          <NavLink to="/exams">Exams</NavLink>
          <NavLink to="/assignments">Assignments</NavLink>
          <NavLink to="/content">Course content</NavLink>
          <NavLink to="/me/assignments">My Assignments</NavLink>
        </>
      )}
      <button className="theme-toggle" onClick={toggleTheme}>{theme === 'light' ? 'Dark mode' : 'Light mode'}</button>
      <button onClick={() => api.logout().then(() => { window.location.href = '/login'; })}>Logout</button>
    </nav>
  );
}
