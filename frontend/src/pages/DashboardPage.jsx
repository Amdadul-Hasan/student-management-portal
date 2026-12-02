import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SECTIONS = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function DashboardPage() {
  const [section, setSection] = useState('');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    api.getDashboard(section || undefined).then(setRows).catch((err) => setError(err.message));
  }, [section]);

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <select value={section} onChange={(e) => setSection(e.target.value)}>
        {SECTIONS.map((s) => <option key={s} value={s}>{s || 'All sections'}</option>)}
      </select>
      {error && <p className="error">{error}</p>}
      <table>
        <thead>
          <tr><th>Roll</th><th>Name</th><th>Section</th><th>Attendance</th><th>Exam Score</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.roll_number}>
              <td>{r.roll_number}</td>
              <td>{r.name}</td>
              <td>{r.section}</td>
              <td>{r.sessions_total === 0 ? '—' : `${r.attendance_pct}% (${r.sessions_present}/${r.sessions_total})`}</td>
              <td>{r.total_score} / {r.total_possible}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
