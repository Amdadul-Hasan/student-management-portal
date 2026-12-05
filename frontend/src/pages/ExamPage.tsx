import React, { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import type { ExamPublic, SubmitExamResult } from 'portal-shared';
import { api } from '../api';

export default function ExamPage() {
  const { token } = useParams<{ token: string }>();
  const [exam, setExam] = useState<ExamPublic | null>(null);
  const [roll, setRoll] = useState('');
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<SubmitExamResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getExamPublic(token!).then(setExam).catch((err) => setError((err as Error).message));
  }, [token]);

  function start(e: FormEvent) {
    e.preventDefault();
    if (!roll || !exam) return;
    setAnswers(new Array(exam.questions.length).fill(null));
    setStarted(true);
  }

  async function submit() {
    setError('');
    try {
      const res = await api.submitExam(token!, roll, answers);
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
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
        <form onSubmit={start}>
          <input placeholder="Roll number" value={roll} onChange={(e) => setRoll(e.target.value)} />
          <button type="submit">Start</button>
        </form>
      </div>
    );
  }

  return (
    <div className="exam-form">
      <h1>{exam.title}</h1>
      {exam.questions.map((q, qi) => (
        <div key={qi} className="question">
          <p>{qi + 1}. {q.question} ({q.marks} marks)</p>
          {q.options.map((opt, oi) => (
            <label key={oi} className="option">
              <input
                type="radio"
                name={`q${qi}`}
                checked={answers[qi] === oi}
                onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
              />
              {opt}
            </label>
          ))}
        </div>
      ))}
      <button onClick={submit}>Submit Exam</button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
