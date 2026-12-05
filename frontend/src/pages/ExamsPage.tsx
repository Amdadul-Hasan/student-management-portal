import React, { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { ExamListItem } from 'portal-shared';
import { api } from '../api';

export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

// datetime-local values have no offset; new Date() reads them as the browser's local time.
const toIso = (local: string) => (local ? new Date(local).toISOString() : '');

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [title, setTitle] = useState('');
  const [json, setJson] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [story, setStory] = useState('');
  const [error, setError] = useState('');

  function load() {
    api.getExams().then(setExams).catch((err: Error) => setError(err.message));
  }
  useEffect(load, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const questions = JSON.parse(json);
      await api.createExam(title, questions, toIso(startsAt), toIso(endsAt), story || null);
      setTitle('');
      setJson('');
      setStartsAt('');
      setEndsAt('');
      setStory('');
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="page">
      <h1>Exams</h1>
      <form onSubmit={create}>
        <input placeholder="Exam title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <label className="field">
          <span className="field-label">Opens at</span>
          <input type="datetime-local" aria-label="Opens at" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Closes at</span>
          <input type="datetime-local" aria-label="Closes at" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </label>
        <textarea
          rows={10}
          placeholder='[{"question":"...","options":["A","B"],"answer":0,"marks":2}]'
          value={json}
          onChange={(e) => setJson(e.target.value)}
        />
        <textarea
          rows={6}
          placeholder="Story in markdown (optional), shown beside the questions"
          aria-label="Story in markdown"
          value={story}
          onChange={(e) => setStory(e.target.value)}
        />
        <button type="submit">Create Exam</button>
      </form>
      {error && <p className="error">{error}</p>}

      <div className="card">
      <h2>Existing exams</h2>
      <ul className="list">
        {exams.map((e) => (
          <li key={e.id}>
            <strong>{e.title}</strong>
            <span className="meta">{e.submission_count} submissions</span>
            {e.starts_at && e.ends_at && <span className="meta">{fmtDateTime(e.starts_at)} to {fmtDateTime(e.ends_at)}</span>}
            <code>/exam/{e.share_token}</code>
            <Link className="btn-ghost export-link spacer" to={`/exams/${e.id}/submissions`}>View submissions</Link>
            <a className="btn-ghost export-link" href={`/api/exams/${e.id}/export`} download>Export</a>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
