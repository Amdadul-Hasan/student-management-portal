import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SECTIONS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function SessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [section, setSection] = useState(SECTIONS[0]);
  const [maxMarks, setMaxMarks] = useState(10);
  const [active, setActive] = useState(null);
  const [activeDetail, setActiveDetail] = useState(null);
  const [error, setError] = useState('');

  function load() {
    api.getSessions().then((list) => {
      setSessions(list);
      const activeSession = list.find((s) => s.status === 'active') || null;
      setActive(activeSession);
      if (activeSession) {
        api.getSession(activeSession.id).then(setActiveDetail).catch((err) => setError(err.message));
      } else {
        setActiveDetail(null);
      }
    }).catch((err) => setError(err.message));
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  async function start(e) {
    e.preventDefault();
    setError('');
    try {
      await api.startSession(section, Number(maxMarks));
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function close(id) {
    await api.closeSession(id);
    load();
  }

  return (
    <div className="page">
      <h1>Sessions</h1>
      {!active && (
        <form onSubmit={start}>
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="number" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
          <button type="submit">Start</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      {active && (
        <div className="active-session">
          <p>Active session: {active.section} ({active.max_marks} marks) — {active.present_count}/{active.total_students} present</p>
          <button onClick={() => close(active.id)}>Close Session</button>
          {activeDetail && (
            <div className="live-roll">
              <p>Present: {activeDetail.present.length ? activeDetail.present.join(', ') : '—'}</p>
              <p>Absent: {activeDetail.absent.length ? activeDetail.absent.join(', ') : '—'}</p>
            </div>
          )}
        </div>
      )}
      <h2>History</h2>
      <ul>
        {sessions.map((s) => (
          <li key={s.id}>
            {s.section} · {s.started_at} · {s.max_marks} marks · {s.present_count}/{s.total_students} present · {s.status}
          </li>
        ))}
      </ul>
    </div>
  );
}
