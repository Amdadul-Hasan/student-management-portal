import React from 'react';
import type { Question } from 'portal-shared';

export const emptyQuestion = (): Question => ({ question: '', options: ['', ''], answer: 0, marks: 1 });

interface Props {
  questions: Question[];
  onChange: (questions: Question[]) => void;
  locked: boolean;
}

export default function ExamQuestionEditor({ questions, onChange, locked }: Props) {
  function change(index: number, patch: Partial<Question>) {
    onChange(questions.map((q, i) => i === index ? { ...q, ...patch } : q));
  }

  function removeOption(index: number, option: number) {
    const q = questions[index];
    const options = q.options.filter((_, i) => i !== option);
    const answer = q.answer === option ? 0 : q.answer > option ? q.answer - 1 : q.answer;
    change(index, { options, answer });
  }

  return (
    <div className="exam-question-editor">
      <h3>Questions</h3>
      {questions.map((q, index) => (
        <fieldset className="exam-question-fields" key={index}>
          <legend>Question {index + 1}</legend>
          <label>
            Question {index + 1} text
            <textarea aria-label={`Question ${index + 1} text`} rows={3} value={q.question} onChange={(e) => change(index, { question: e.target.value })} />
          </label>
          {q.options.map((option, i) => (
            <div className="exam-option-editor" key={i}>
              <label>
                Question {index + 1} option {i + 1}
                <textarea aria-label={`Question ${index + 1} option ${i + 1}`} rows={2} value={option} onChange={(e) => change(index, { options: q.options.map((text, n) => n === i ? e.target.value : text) })} />
              </label>
              <label className="exam-correct-option">
                <input type="radio" name={`answer-${index}`} checked={q.answer === i} disabled={locked}
                  onChange={() => change(index, { answer: i })} />
                Correct option {i + 1}
              </label>
              <button type="button" className="btn-ghost" disabled={locked || q.options.length <= 2}
                onClick={() => removeOption(index, i)}>Remove option {i + 1}</button>
            </div>
          ))}
          <label>
            Question {index + 1} marks
            <input type="number" step="any" min="0" value={Number.isFinite(q.marks) ? q.marks : ''} disabled={locked}
              onChange={(e) => change(index, { marks: e.target.valueAsNumber })} />
          </label>
          <div className="exam-editor-actions">
            <button type="button" className="btn-ghost" disabled={locked} onClick={() => change(index, { options: [...q.options, ''] })}>Add option</button>
            <button type="button" className="btn-ghost" disabled={locked} onClick={() => onChange(questions.filter((_, i) => i !== index))}>Remove question</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn-ghost" disabled={locked} onClick={() => onChange([...questions, emptyQuestion()])}>Add question</button>
    </div>
  );
}
