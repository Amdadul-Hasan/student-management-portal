import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ExamAnalysis } from 'portal-shared';
import { api } from '../api';

const TOO_HARD_BELOW = 30;
const TOO_EASY_ABOVE = 95;

function flag(percent: number | null) {
  if (percent === null) return null;
  if (percent < TOO_HARD_BELOW) return 'Too hard';
  if (percent > TOO_EASY_ABOVE) return 'Too easy';
  return null;
}

export default function ExamAnalysisPage() {
  const { id } = useParams();
  const [analysis, setAnalysis] = useState<ExamAnalysis | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getExamAnalysis(Number(id)).then(setAnalysis).catch((err: Error) => setError(err.message));
  }, [id]);

  return (
    <div className="page">
      <h1>Item analysis</h1>
      <p><Link to={`/exams/${id}/submissions`}>Back to submissions</Link></p>
      {error && <p className="error">{error}</p>}
      {!analysis && !error && <p>Loading...</p>}

      {analysis && analysis.submission_count === 0 && <p className="empty">No submissions yet.</p>}

      {analysis && analysis.submission_count > 0 && (
        <div className="card">
          <p className="meta">{analysis.submission_count} submissions. Unanswered counts as wrong.</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>Question</th><th>Answered</th><th>Correct</th><th>Option counts</th></tr>
              </thead>
              <tbody>
                {analysis.questions.map((q) => {
                  const label = flag(q.percent_correct);
                  return (
                    <tr key={q.index} className={label ? 'row-flagged' : undefined}>
                      <td>{q.index + 1}</td>
                      <td>{q.question}</td>
                      <td>{q.answered}</td>
                      <td>
                        {q.percent_correct}%
                        {label && <strong> {label}</strong>}
                      </td>
                      <td>
                        {q.option_counts.map((count, i) => (
                          <div key={i}>
                            {String.fromCharCode(65 + i)}: {count}
                            {q.correct_options.includes(i) && <strong> ✓ correct</strong>}
                          </div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
