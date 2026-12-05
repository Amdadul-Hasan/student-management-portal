import React, { useEffect, useState, type FormEvent } from 'react';
import type { AttendanceStatus } from 'portal-shared';
import { api } from '../api';
import SessionStats from '../components/SessionStats';

export default function AttendancePage() {
  const [status, setStatus] = useState<AttendanceStatus | null>(null);
  const [roll, setRoll] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const load = () => api.attendanceStatus().then(setStatus).catch(() => {});
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.markAttendance(roll);
      setMessage(`Attendance marked for roll ${res.roll_number}. You earned ${status?.active ? status.max_marks : 0} marks.`);
      api.attendanceStatus().then(setStatus).catch(() => {});
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!status) return <div className="centered-card"><p>Loading...</p></div>;

  return (
    <div className="centered-card">
      <h1>CSE 3100 — Attendance</h1>
      {status.active ? (
        <>
          <p>Section {status.section} — session is active ({status.max_marks} marks)</p>
          <SessionStats
            startedAt={status.started_at}
            expiresAt={status.expires_at}
            present={status.present_count}
            total={status.total_students}
          />
          <form onSubmit={handleSubmit}>
            <input placeholder="Roll number" value={roll} onChange={(e) => setRoll(e.target.value)} />
            <button type="submit">Mark Present</button>
          </form>
          {message && <p className="success">{message}</p>}
          {error && <p className="error">{error}</p>}
        </>
      ) : (
        <p>No attendance session is running right now.</p>
      )}
    </div>
  );
}
