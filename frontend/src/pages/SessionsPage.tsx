import React, { useEffect, useState, type FormEvent } from 'react';
import { SECTIONS, type Section, type SessionDetail, type SessionListItem } from 'portal-shared';
import { api } from '../api';
import Select from '../components/Select';

const SECTION_OPTIONS = SECTIONS.map((s) => ({ value: s, label: s }));

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [section, setSection] = useState<Section>(SECTIONS[0]);
  const [maxMarks, setMaxMarks] = useState('10');
  const [active, setActive] = useState<SessionListItem | null>(null);
  const [activeDetail, setActiveDetail] = useState<SessionDetail | null>(null);
  const [error, setError] = useState('');

  function load() {
    api.getSessions().then((list) => {
      setSessions(list);
      const activeSession = list.find((s) => s.status === 'active') || null;
      setActive(activeSession);
      if (activeSession) {
        api.getSession(activeSession.id).then(setActiveDetail).catch((err: Error) => setError(err.message));
      } else {
        setActiveDetail(null);
      }
    }).catch((err: Error) => setError(err.message));
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  async function start(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.startSession(section, Number(maxMarks));
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function close(id: number) {
    await api.closeSession(id);
    load();
  }

  return (
    <div className="page">
      <h1>Sessions</h1>
      {!active && (
        <form onSubmit={start}>
          <Select value={section} onChange={setSection} options={SECTION_OPTIONS} label="Section" />
          <input type="number" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
          <button type="submit">Start</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      {active && (
        <div className="active-session">
          <p>Active session: {active.section} ({active.max_marks} marks) — {active.present_count}/{active.total_students} present</p>
          <button className="btn-dark" onClick={() => close(active.id)}>Close Session</button>
          {activeDetail && (
            <div className="live-roll">
              <p>Present: {activeDetail.present.length ? activeDetail.present.join(', ') : '—'}</p>
              <p>Absent: {activeDetail.absent.length ? activeDetail.absent.join(', ') : '—'}</p>
            </div>
          )}
        </div>
      )}
      <div className="card">
      <h2>History</h2>
      <ul className="list">
        {sessions.map((s) => (
          <li key={s.id}>
            <strong>{s.section}</strong>
            <span className="meta">{s.started_at} · {s.max_marks} marks · {s.present_count}/{s.total_students} present</span>
            <span className={`chip spacer ${s.status === 'active' ? 'chip-green' : ''}`}>{s.status}</span>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
