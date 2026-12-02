import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [title, setTitle] = useState('');
  const [json, setJson] = useState('');
  const [error, setError] = useState('');
  const [submissions, setSubmissions] = useState(null);

  function load() {
    api.getExams().then(setExams).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function create(e) {
    e.preventDefault();
    setError('');
    try {
      const questions = JSON.parse(json);
      await api.createExam(title, questions);
      setTitle('');
      setJson('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewSubmissions(id) {
    try {
      const rows = await api.getExamSubmissions(id);
      setSubmissions({ id, rows });
    } catch (err) {
      setError(err.message);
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

      <h2>Existing exams</h2>
      <ul>
        {exams.map((e) => (
          <li key={e.id}>
            {e.title} — {e.submission_count} submissions — link: <code>/exam/{e.share_token}</code>{' '}
            <button onClick={() => viewSubmissions(e.id)}>View submissions</button>
          </li>
        ))}
      </ul>

      {submissions && (
        <div>
          <h3>Submissions</h3>
          <ul>
            {submissions.rows.map((r, i) => <li key={i}>{r.roll_number} — {r.name}: {r.score}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
