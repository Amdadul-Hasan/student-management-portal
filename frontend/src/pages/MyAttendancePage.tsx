import React, { useEffect, useState } from 'react';
import type { MyAttendanceResponse } from 'portal-shared';
import { api } from '../api';
import { parseUtc } from '../components/SessionStats';

const formatDate = (value: string) => new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(parseUtc(value));

export default function MyAttendancePage() {
  const [attendance, setAttendance] = useState<MyAttendanceResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.myAttendance().then(setAttendance).catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <main className="centered-card"><h1>My attendance</h1><p className="error">{error}</p></main>;
  if (!attendance) return <main className="centered-card"><h1>My attendance</h1><p>Loading...</p></main>;

  return (
    <main className="centered-card">
      <h1>My attendance</h1>
      {attendance.held === 0 ? (
        <p>No closed attendance sessions yet.</p>
      ) : (
        <>
          <p>Attendance percentage: <strong>{attendance.percentage}%</strong></p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Date</th><th>Session</th><th>Status</th></tr>
              </thead>
              <tbody>
                {attendance.sessions.map((session) => (
                  <tr key={session.session_id}>
                    <td>{formatDate(session.started_at)}</td>
                    <td>{session.name || 'Untitled session'}</td>
                    <td>{session.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
