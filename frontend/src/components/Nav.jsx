import React from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Nav() {
  return (
    <nav className="nav">
      <Link to="/dashboard">Dashboard</Link>
      <Link to="/sessions">Sessions</Link>
      <Link to="/students">Students</Link>
      <Link to="/exams">Exams</Link>
      <button onClick={() => api.logout().then(() => { window.location.href = '/login'; })}>Logout</button>
    </nav>
  );
}
