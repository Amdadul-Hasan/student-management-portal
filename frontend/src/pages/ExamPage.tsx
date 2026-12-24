import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import Markdown from 'react-markdown';
import type { ExamPublic, PublicQuestion, SubmittedAnswer, SubmitExamResult } from 'portal-shared';
import { api } from '../api';
import { fmtDuration } from '../components/SessionStats';
import { fmtDateTime } from './ExamsPage';

// Answers are cached per exam and roll number until a submit succeeds,
// so a refresh or a failed request doesn't lose them.
const storageKey = (token: string, roll: string) => `exam-answers:${token}:${roll}`;

function loadAnswers(key: string, questions: PublicQuestion[]): SubmittedAnswer[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');

    if (Array.isArray(saved) && saved.length === questions.length) {
      return saved.map((value, index) => {
        const question = questions[index];

        if (question.type === 'single') {
          return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < question.options.length
            ? value
            : null;
        }

        if (Array.isArray(value) && value.every((item) => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < question.options.length)) {
          return [...new Set(value)].sort((a, b) => a - b);
        }

        return null;
      });
    }
  } catch {
    // corrupt entry: start fresh
  }

  return new Array(questions.length).fill(null);
}

export default function ExamPage() {
  const { token } = useParams<{ token: string }>();
  const [exam, setExam] = useState<ExamPublic | null>(null);
  const [roll, setRoll] = useState('');
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<SubmittedAnswer[]>([]);
  const [result, setResult] = useState<SubmitExamResult | null>(null);
  const [error, setError] = useState('');
  // Local Date.now() values. The deadline comes from the server's remaining_seconds, so a wrong student clock doesn't matter.
  const [startedAt, setStartedAt] = useState(0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  // Auto-submit runs from the timer effect, which would otherwise see stale answers.
  const answersRef = useRef(answers);
  answersRef.current = answers;
  // Set once a submit is sent, so the timer and the button can't both submit (or retry every second).
  const submittingRef = useRef(false);

  useEffect(() => {
    api.getExamPublic(token!).then(setExam).catch((err) => setError((err as Error).message));
  }, [token]);

  useEffect(() => {
    if (started && !result) localStorage.setItem(storageKey(token!, roll), JSON.stringify(answers));
  }, [answers]);

  useEffect(() => {
    if (!started || result) return;

    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [started, result]);

  const timeUp = deadline !== null && now >= deadline;

  useEffect(() => {
    if (timeUp) submit();
  }, [timeUp]);

  async function start(e: FormEvent) {
    e.preventDefault();

    if (!roll || !exam) return;

    setError('');

    try {
      const { remaining_seconds } = await api.startExam(token!, roll);
      // Questions are hidden until the exam opens, so the copy loaded with the page may be empty.
      const openExam = await api.getExamPublic(token!);
      setExam(openExam);
      const t = Date.now();
      setStartedAt(t);
      setNow(t);
      setDeadline(remaining_seconds === null ? null : t + remaining_seconds * 1000);
      setAnswers(loadAnswers(storageKey(token!, roll), openExam.questions));
      setStarted(true);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function submit() {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setError('');

    try {
      setResult(await api.submitExam(token!, roll, answersRef.current));
      localStorage.removeItem(storageKey(token!, roll));
    } catch (err) {
      setError((err as Error).message);
      // Let the student retry by hand, unless time is up (the server would refuse anyway).
      submittingRef.current = deadline !== null && Date.now() >= deadline;
    }
  }

  if (error && !exam) return <div className="centered-card"><p className="error">{error}</p></div>;

  if (!exam) return <div className="centered-card"><p>Loading...</p></div>;

  if (result) {
    return (
      <div className="centered-card">
        <h1>{exam.title}</h1>
        <p>Your score: {result.score} / {result.max_score}</p>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="centered-card">
        <h1>{exam.title}</h1>
        {exam.starts_at && exam.ends_at && <p>Opens {fmtDateTime(exam.starts_at)}, closes {fmtDateTime(exam.ends_at)}.</p>}
        <form onSubmit={start}>
          <input placeholder="Roll number" value={roll} onChange={(e) => setRoll(e.target.value)} />
          <button type="submit">Start</button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  const form = (
    <div className="exam-form">
      <h1>{exam.title}</h1>
      <div className="exam-timer stat" role="timer" aria-live="off">
        <span className="stat-value">{fmtDuration(deadline !== null ? deadline - now : now - startedAt)}</span>
        <span className="stat-label">{deadline !== null ? (timeUp ? 'Time is up, submitting...' : 'Time left') : 'Elapsed'}</span>
      </div>
      {exam.questions.map((q, qi) => (
        <div key={qi} className="question">
          <p>{qi + 1}. {q.question} ({q.marks} marks)</p>
          {q.type === 'multiple' && <p>Select all that apply</p>}
          {q.options.map((opt, oi) => (
            <label key={oi} className="option">
              {q.type === 'single' ? (
                <input
                  type="radio"
                  name={`q${qi}`}
                  checked={answers[qi] === oi}
                  disabled={timeUp}
                  onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                />
              ) : (
                <input
                  type="checkbox"
                  checked={Array.isArray(answers[qi]) && answers[qi].includes(oi)}
                  disabled={timeUp}
                  onChange={() => setAnswers((a) => a.map((v, i) => {
                    if (i !== qi) return v;

                    const selected = Array.isArray(v) ? v : [];
                    const next = selected.includes(oi)
                      ? selected.filter((answer) => answer !== oi)
                      : [...selected, oi].sort((left, right) => left - right);
                    return next.length === 0 ? null : next;
                  }))}
                />
              )}
              {opt}
            </label>
          ))}
        </div>
      ))}
      <button onClick={submit} disabled={timeUp}>Submit Exam</button>
      {error && <p className="error">{error}</p>}
    </div>
  );

  if (!exam.story) return form;

  // react-markdown does not render raw HTML, so a story can't inject script into the exam page.
  return (
    <div className="exam-with-story">
      {form}
      <aside className="exam-story" aria-label="Story">
        <Markdown>{exam.story}</Markdown>
      </aside>
    </div>
  );
}
