import React, { useEffect, useState } from 'react';
import { SECTIONS, type DashboardRow, type Section } from 'portal-shared';
import { api } from '../api';
import Select from '../components/Select';

const SECTION_OPTIONS = ['', ...SECTIONS].map((s) => ({ value: s as '' | Section, label: s || 'All sections' }));

export default function DashboardPage() {
  const [section, setSection] = useState<'' | Section>('');
  const [rows, setRows] = useState<DashboardRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    api.getDashboard(section || undefined).then(setRows).catch((err: Error) => setError(err.message));
  }, [section]);

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <Select value={section} onChange={setSection} options={SECTION_OPTIONS} label="Section filter" />
      {error && <p className="error">{error}</p>}
      <div className="card table-wrap">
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
    </div>
  );
}
