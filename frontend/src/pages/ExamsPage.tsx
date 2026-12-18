import React, { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Exam, ExamListItem, Question } from 'portal-shared';
import { api } from '../api';
import ExamQuestionEditor, { emptyQuestion } from '../components/ExamQuestionEditor';

export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

// datetime-local values have no offset; new Date() reads them as the browser's local time.
const toIso = (local: string) => (local ? new Date(local).toISOString() : '');
const toLocal = (iso: string | null) => {
  if (iso === null) return '';

  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

// Preserve the exact stored timestamp if its minute-level input was not edited.
const editedTime = (local: string, original: string | null) => local === toLocal(original) ? original : toIso(local);

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamListItem[]>([]);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState<Question[]>([emptyQuestion()]);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [story, setStory] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const locked = editing !== null && (editing.starts_at === null || Date.parse(editing.starts_at) <= now);

  function load() {
    api.getExams().then(setExams).catch((err: Error) => setError(err.message));
  }
  useEffect(load, []);
  useEffect(() => {
    if (!editing) return;

    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [editing]);

  function reset() {
    setEditing(null);
    setTitle('');
    setQuestions([emptyQuestion()]);
    setStartsAt('');
    setEndsAt('');
    setStory('');
    setError('');
  }

  async function edit(id: number) {
    setError('');
    setBusy(true);
    try {
      const exam = await api.getExam(id);
      setEditing(exam);
      setNow(Date.now());
      setTitle(exam.title);
      setQuestions(exam.questions);
      setStartsAt(toLocal(exam.starts_at));
      setEndsAt(toLocal(exam.ends_at));
      setStory(exam.story ?? '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;

    setError('');
    setBusy(true);
    try {
      if (editing) {
        await api.updateExam(editing.id, {
          title, questions, story: story || null,
          starts_at: editedTime(startsAt, editing.starts_at),
          ends_at: editedTime(endsAt, editing.ends_at),
        });
      } else {
        await api.createExam(title, questions, toIso(startsAt), toIso(endsAt), story || null);
      }
      reset();
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <h1>Exams</h1>
      <form onSubmit={save} noValidate>
        <h2>{editing ? 'Edit exam' : 'Create exam'}</h2>
        {locked && <p role="status">This exam has started. Only title, story, question text and option text can be changed. Answers, marks, counts and times are locked.</p>}
        <fieldset className="exam-form-fields" disabled={busy}>
          <input aria-label="Exam title" placeholder="Exam title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <label className="field">
            <span className="field-label">Opens at</span>
            <input type="datetime-local" aria-label="Opens at" disabled={locked} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Closes at</span>
            <input type="datetime-local" aria-label="Closes at" disabled={locked} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </label>
          <ExamQuestionEditor questions={questions} onChange={setQuestions} locked={locked} />
          <textarea
            rows={6}
            placeholder="Story in markdown (optional), shown beside the questions"
            aria-label="Story in markdown"
            value={story}
            onChange={(e) => setStory(e.target.value)}
          />
          <div className="exam-editor-actions">
            <button type="submit">{editing ? 'Save Changes' : 'Create Exam'}</button>
            {editing && <button type="button" className="btn-ghost" onClick={reset}>Cancel</button>}
          </div>
        </fieldset>
      </form>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="card">
        <h2>Existing exams</h2>
        <ul className="list">
          {exams.map((e) => (
            <li key={e.id}>
              <strong>{e.title}</strong>
              <span className="meta">{e.submission_count} submissions</span>
              {e.starts_at && e.ends_at && <span className="meta">{fmtDateTime(e.starts_at)} to {fmtDateTime(e.ends_at)}</span>}
              <code>/exam/{e.share_token}</code>
              <button type="button" className="btn-ghost spacer" disabled={busy} onClick={() => edit(e.id)}>Edit</button>
              <Link className="btn-ghost export-link" to={`/exams/${e.id}/submissions`}>View submissions</Link>
              <a className="btn-ghost export-link" href={`/api/exams/${e.id}/export`} download>Export</a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
