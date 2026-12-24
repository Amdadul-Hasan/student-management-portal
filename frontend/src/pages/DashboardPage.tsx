import React, { useEffect, useState } from 'react';
import { LOW_ATTENDANCE_THRESHOLD, SECTIONS, type DashboardRow, type LowAttendanceRow, type Section } from 'portal-shared';
import { api } from '../api';
import Select from '../components/Select';

const SECTION_OPTIONS = ['', ...SECTIONS].map((s) => ({ value: s as '' | Section, label: s || 'All sections' }));

export default function DashboardPage() {
  const [section, setSection] = useState<'' | Section>('');
  const [rows, setRows] = useState<DashboardRow[]>([]);
  const [lowAttendance, setLowAttendance] = useState<LowAttendanceRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    let cancelled = false;
    api.getDashboard(section || undefined).then((data) => {
      if (cancelled) return;
      setRows(data.rows);
      setLowAttendance(data.low_attendance);
    }).catch((err: Error) => {
      if (!cancelled) setError(err.message);
    });
    return () => { cancelled = true; };
  }, [section]);

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <Select value={section} onChange={setSection} options={SECTION_OPTIONS} label="Section filter" />
      {error && <p className="error">{error}</p>}
      <section className="card table-wrap" aria-labelledby="low-attendance-title">
        <h2 id="low-attendance-title">Low attendance alerts</h2>
        {lowAttendance.length === 0 ? (
          <p>No students are below {LOW_ATTENDANCE_THRESHOLD}%.</p>
        ) : (
          <table aria-label="Low attendance alerts">
            <thead>
              <tr><th>Roll</th><th>Name</th><th>Section</th><th>Percentage</th></tr>
            </thead>
            <tbody>
              {lowAttendance.map((student) => (
                <tr key={student.student_id}>
                  <td>{student.roll_number}</td><td>{student.name}</td>
                  <td>{student.section}</td><td>{student.percentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <div className="card table-wrap">
      <table aria-label="Student overview">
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
