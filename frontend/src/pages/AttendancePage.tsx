import React, { useEffect, useState } from 'react';
import type { AttendanceStatus, MeResponse } from 'portal-shared';
import { api } from '../api';
import SessionStats from '../components/SessionStats';

export default function AttendancePage() {
  const [status, setStatus] = useState<AttendanceStatus | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.me().then(setMe).catch((err: Error) => setError(err.message));

    const load = () => api.attendanceStatus().then(setStatus).catch((err: Error) => setError(err.message));
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  async function handleSubmit() {
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const res = await api.markAttendance();
      setMessage(`Attendance marked for roll ${res.roll_number}. You earned ${status?.active ? status.max_marks : 0} marks.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!status || !me) {
    return <div className="centered-card"><p>{error ? <span className="error">{error}</span> : 'Loading...'}</p></div>;
  }

  return (
    <div className="centered-card">
      <h1>CSE 3100 — Attendance</h1>
      {me.student && <p>{me.student.name}</p>}
      {status.active ? (
        <>
          <p>Section {status.section} — session is active ({status.max_marks} marks)</p>
          <SessionStats
            startedAt={status.started_at}
            expiresAt={status.expires_at}
            present={status.present_count}
            total={status.total_students}
          />
          <button type="button" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Marking...' : 'Mark present'}
          </button>
          {message && <p className="success">{message}</p>}
          {error && <p className="error">{error}</p>}
        </>
      ) : (
        <p>No attendance session is running right now.</p>
      )}
      {error && !status.active && <p className="error">{error}</p>}
    </div>
  );
}
