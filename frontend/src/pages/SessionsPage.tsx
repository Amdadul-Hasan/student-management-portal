import React, { useEffect, useState, type FormEvent } from 'react';
import { SECTIONS, type Section, type SessionDetail, type SessionListItem } from 'portal-shared';
import { api } from '../api';
import Select from '../components/Select';
import TimePicker from '../components/TimePicker';
import SessionStats, { parseUtc } from '../components/SessionStats';

const SECTION_OPTIONS = SECTIONS.map((s) => ({ value: s, label: s }));
const FILTER_SECTION_OPTIONS: { value: Section | ''; label: string }[] = [{ value: '', label: 'All sections' }, ...SECTION_OPTIONS];

// Show DB timestamps in local 12-hour time.
const fmt = (utc: string) => parseUtc(utc).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
const fmtStart = (utc: string) => `${parseUtc(utc).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}, ${fmt(utc)}`;

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [section, setSection] = useState<Section>(SECTIONS[0]);
  const [name, setName] = useState('');
  const [maxMarks, setMaxMarks] = useState('10');
  const [expiresAt, setExpiresAt] = useState('');
  const [active, setActive] = useState<SessionListItem | null>(null);
  const [activeDetail, setActiveDetail] = useState<SessionDetail | null>(null);
  const [error, setError] = useState('');
  const [filterSection, setFilterSection] = useState<Section | ''>('');
  const [filterName, setFilterName] = useState('');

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
      // The time input is HH:MM today in the browser's timezone; the API wants an instant.
      let expires: string | undefined;
      if (expiresAt) {
        const [h, m] = expiresAt.split(':').map(Number);
        const when = new Date();
        when.setHours(h, m, 0, 0);
        expires = when.toISOString();
      }
      await api.startSession(section, Number(maxMarks), expires, name);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function close(id: number) {
    await api.closeSession(id);
    load();
  }

  const visible = sessions.filter((s) =>
    (!filterSection || s.section === filterSection) &&
    (s.name ?? '').toLowerCase().includes(filterName.trim().toLowerCase()));

  return (
    <div className="page">
      <h1>Sessions</h1>
      {!active && (
        <form className="session-form" onSubmit={start}>
          <div className="field">
            <span className="field-label">Section</span>
            <Select value={section} onChange={setSection} options={SECTION_OPTIONS} label="Section" />
          </div>
          <div className="field">
            <span className="field-label">Name (optional)</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} aria-label="Name" />
          </div>
          <div className="field">
            <span className="field-label">Max marks</span>
            <input type="number" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} aria-label="Max marks" />
          </div>
          <div className="field">
            <span className="field-label">Expires at (optional)</span>
            <TimePicker value={expiresAt} onChange={setExpiresAt} label="Expires at" />
          </div>
          <button type="submit">Start</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      {active && (
        <div className="active-session">
          <p>Active session: {active.name ? `${active.name} · ` : ''}{active.section} ({active.max_marks} marks){active.expires_at && ` — expires ${fmt(active.expires_at)}`}</p>
          <SessionStats
            startedAt={active.started_at}
            expiresAt={active.expires_at}
            present={active.present_count}
            total={active.total_students}
          />
          <button className="btn-dark" onClick={() => close(active.id)}>Close Session</button>
          {activeDetail && activeDetail.id === active.id && (
            <div className="live-roll">
              <p>Present: {activeDetail.present.length ? activeDetail.present.join(', ') : '—'}</p>
              <p>Absent: {activeDetail.absent.length ? activeDetail.absent.join(', ') : '—'}</p>
            </div>
          )}
        </div>
      )}
      <div className="card">
      <h2>History</h2>
      <div className="history-filter">
        <Select value={filterSection} onChange={setFilterSection} options={FILTER_SECTION_OPTIONS} label="Filter by section" />
        <input type="search" value={filterName} onChange={(e) => setFilterName(e.target.value)} placeholder="Filter by title" aria-label="Filter by title" />
      </div>
      <ul className="list">
        {visible.map((s) => (
          <li key={s.id}>
            <strong>{s.name ? `${s.name} · ${s.section}` : s.section}</strong>
            <span className="meta">{fmtStart(s.started_at)}{s.expires_at && ` · expires ${fmt(s.expires_at)}`} · {s.max_marks} marks · {s.present_count}/{s.total_students} present</span>
            <span className={`chip spacer ${s.status === 'active' ? 'chip-green' : ''}`}>{s.status}</span>
            <a className="btn-ghost export-link" href={`/api/sessions/${s.id}/export`} download>Export</a>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
