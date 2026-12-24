import React from "react";
import type { Question } from "portal-shared";
import Select from "./Select";

export const emptyQuestion = (): Question => ({
  type: "single",
  question: "",
  options: ["", ""],
  answer: 0,
  marks: 1,
});

interface Props {
  questions: Question[];
  onChange: (questions: Question[]) => void;
  locked: boolean;
}

export default function ExamQuestionEditor({
  questions,
  onChange,
  locked,
}: Props) {
  function change(
    index: number,
    patch: {
      question?: string;
      options?: string[];
      answer?: number;
      answers?: number[];
      marks?: number;
    },
  ) {
    onChange(
      questions.map((q, i) =>
        i === index
          ? q.type === "single"
            ? { ...q, ...patch, type: "single" }
            : { ...q, ...patch, type: "multiple" }
          : q,
      ),
    );
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const newIndex = index + direction;

    if (locked || newIndex < 0 || newIndex >= questions.length) {
      return;
    }

    const updatedQuestions = [...questions];

    [updatedQuestions[index], updatedQuestions[newIndex]] = [
      updatedQuestions[newIndex],
      updatedQuestions[index],
    ];

    onChange(updatedQuestions);
  }

  function changeType(index: number, type: "single" | "multiple") {
    const q = questions[index];

    if (type === "multiple") {
      const answers = q.type === "single" ? [q.answer] : q.answers;

      onChange(
        questions.map((item, i) =>
          i === index
            ? {
                type: "multiple",
                question: q.question,
                options: q.options,
                answers,
                marks: q.marks,
              }
            : item,
        ),
      );
    } else {
      const answer = q.type === "multiple" ? (q.answers[0] ?? 0) : q.answer;

      onChange(
        questions.map((item, i) =>
          i === index
            ? {
                type: "single",
                question: q.question,
                options: q.options,
                answer,
                marks: q.marks,
              }
            : item,
        ),
      );
    }
  }

  function toggleAnswer(index: number, option: number) {
    const q = questions[index];

    if (q.type !== "multiple") return;

    const answers = q.answers.includes(option)
      ? q.answers.filter((answer) => answer !== option)
      : [...q.answers, option].sort((a, b) => a - b);

    change(index, { answers });
  }

  function removeOption(index: number, option: number) {
    const q = questions[index];
    const options = q.options.filter((_, i) => i !== option);

    if (q.type === "single") {
      const answer =
        q.answer === option ? 0 : q.answer > option ? q.answer - 1 : q.answer;

      change(index, { options, answer });
    } else {
      const answers = q.answers
        .filter((answer) => answer !== option)
        .map((answer) => (answer > option ? answer - 1 : answer));

      change(index, { options, answers });
    }
  }

  return (
    <div className="exam-question-editor">
      <h3>Questions</h3>

      {questions.map((q, index) => (
        <fieldset className="exam-question-fields" key={index}>
          <legend>Question {index + 1}</legend>

          <div className="exam-editor-actions">
            <button
              type="button"
              className="btn-ghost"
              disabled={locked || index === 0}
              onClick={() => moveQuestion(index, -1)}
              aria-label={`Move question ${index + 1} up`}
            >
              ↑ Move Up
            </button>

            <button
              type="button"
              className="btn-ghost"
              disabled={locked || index === questions.length - 1}
              onClick={() => moveQuestion(index, 1)}
              aria-label={`Move question ${index + 1} down`}
            >
              ↓ Move Down
            </button>
          </div>

          <Select
            value={q.type}
            onChange={(type) => changeType(index, type)}
            options={[
              { value: "single", label: "Single answer" },
              { value: "multiple", label: "Select all that apply" },
            ]}
            label={`Question ${index + 1} type`}
            disabled={locked}
          />

          <label>
            Question {index + 1} text
            <textarea
              aria-label={`Question ${index + 1} text`}
              rows={3}
              value={q.question}
              onChange={(e) => change(index, { question: e.target.value })}
            />
          </label>

          {q.options.map((option, i) => (
            <div className="exam-option-editor" key={i}>
              <label>
                Question {index + 1} option {i + 1}
                <textarea
                  aria-label={`Question ${index + 1} option ${i + 1}`}
                  rows={2}
                  value={option}
                  onChange={(e) =>
                    change(index, {
                      options: q.options.map((text, n) =>
                        n === i ? e.target.value : text,
                      ),
                    })
                  }
                />
              </label>

              <label className="exam-correct-option">
                {q.type === "single" ? (
                  <input
                    type="radio"
                    name={`answer-${index}`}
                    checked={q.answer === i}
                    onChange={() => change(index, { answer: i })}
                  />
                ) : (
                  <input
                    type="checkbox"
                    checked={q.answers.includes(i)}
                    onChange={() => toggleAnswer(index, i)}
                  />
                )}
                Correct option {i + 1}
              </label>

              <button
                type="button"
                className="btn-ghost"
                disabled={locked || q.options.length <= 2}
                onClick={() => removeOption(index, i)}
              >
                Remove option {i + 1}
              </button>
            </div>
          ))}

          <label>
            Question {index + 1} marks
            <input
              type="number"
              step="any"
              min="0"
              value={Number.isFinite(q.marks) ? q.marks : ""}
              onChange={(e) => change(index, { marks: e.target.valueAsNumber })}
            />
          </label>

          <div className="exam-editor-actions">
            <button
              type="button"
              className="btn-ghost"
              disabled={locked}
              onClick={() => change(index, { options: [...q.options, ""] })}
            >
              Add option
            </button>

            <button
              type="button"
              className="btn-ghost"
              disabled={locked}
              onClick={() => onChange(questions.filter((_, i) => i !== index))}
            >
              Remove question
            </button>
          </div>
        </fieldset>
      ))}

      <button
        type="button"
        className="btn-ghost"
        disabled={locked}
        onClick={() => onChange([...questions, emptyQuestion()])}
      >
        Add question
      </button>
    </div>
  );
}
