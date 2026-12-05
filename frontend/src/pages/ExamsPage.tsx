import React, { useEffect, useState, type FormEvent } from 'react';
import type { ExamListItem, ExamSubmissionRow } from 'portal-shared';
import { api } from '../api';

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [title, setTitle] = useState('');
  const [json, setJson] = useState('');
  const [error, setError] = useState('');
  const [submissions, setSubmissions] = useState<{ id: number; rows: ExamSubmissionRow[] } | null>(null);

  function load() {
    api.getExams().then(setExams).catch((err: Error) => setError(err.message));
  }
  useEffect(load, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const questions = JSON.parse(json);
      await api.createExam(title, questions);
      setTitle('');
      setJson('');
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function viewSubmissions(id: number) {
    try {
      const rows = await api.getExamSubmissions(id);
      setSubmissions({ id, rows });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="page">
      <h1>Exams</h1>
      <form onSubmit={create}>
        <input placeholder="Exam title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea
          rows={10}
          placeholder='[{"question":"...","options":["A","B"],"answer":0,"marks":2}]'
          value={json}
          onChange={(e) => setJson(e.target.value)}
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
            <code>/exam/{e.share_token}</code>
            <button className="btn-ghost spacer" onClick={() => viewSubmissions(e.id)}>View submissions</button>
          </li>
        ))}
      </ul>
      </div>

      {submissions && (
        <div className="card">
          <h3>Submissions</h3>
          <ul className="list">
            {submissions.rows.map((r, i) => <li key={i}>{r.roll_number} — {r.name}: {r.score}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
