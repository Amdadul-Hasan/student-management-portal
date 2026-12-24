import { describe, expect, it } from 'vitest';
import { attendanceMarks, gradeSubmission, type Question } from 'portal-shared';

const questions: Question[] = [
  { type: 'single', question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  { type: 'single', question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
];

describe('gradeSubmission', () => {
  it('awards full marks when every answer is right', () => {
    expect(gradeSubmission(questions, [0, 2])).toEqual({ score: 5, maxScore: 5 });
  });

  it('awards only the right questions on a partial answer set', () => {
    expect(gradeSubmission(questions, [0, 1])).toEqual({ score: 2, maxScore: 5 });
    expect(gradeSubmission(questions, [1, 2])).toEqual({ score: 3, maxScore: 5 });
  });

  it('gives zero credit for wrong or missing answers', () => {
    expect(gradeSubmission(questions, [1])).toEqual({ score: 0, maxScore: 5 });
  });

  it('gives zero credit for null (unanswered) entries', () => {
    expect(gradeSubmission(questions, [null, 2])).toEqual({ score: 3, maxScore: 5 });
    expect(gradeSubmission(questions, [null, null])).toEqual({ score: 0, maxScore: 5 });
  });

  it('handles an empty answers array', () => {
    expect(gradeSubmission(questions, [])).toEqual({ score: 0, maxScore: 5 });
  });

  it('scores zero when answers is not an array', () => {
    for (const answers of [undefined, null, 'abc', 7, { 0: 0, 1: 2 }]) {
      expect(gradeSubmission(questions, answers)).toEqual({ score: 0, maxScore: 5 });
    }
  });

  it('compares strictly, so "0" does not match option index 0', () => {
    expect(gradeSubmission(questions, ['0', '2'])).toEqual({ score: 0, maxScore: 5 });
  });

  it('ignores extra answers beyond the question count', () => {
    expect(gradeSubmission(questions, [0, 2, 1, 1])).toEqual({ score: 5, maxScore: 5 });
  });

  it('handles fractional marks and no questions', () => {
    expect(gradeSubmission([{ type: 'single', question: 'Q', options: ['A', 'B'], answer: 1, marks: 1.5 }], [1])).toEqual({
      score: 1.5,
      maxScore: 1.5,
    });
    expect(gradeSubmission([], [0])).toEqual({ score: 0, maxScore: 0 });
  });
});

describe('multiple-answer grading', () => {
  const multiple: Question[] = [
    { type: 'multiple', question: 'Choose both', options: ['A', 'B', 'C'], answers: [0, 2], marks: 4 },
  ];

  it('awards full marks for an exact set regardless of order or duplicates', () => {
    expect(gradeSubmission(multiple, [[2, 0]])).toEqual({ score: 4, maxScore: 4 });
    expect(gradeSubmission(multiple, [[0, 2, 0]])).toEqual({ score: 4, maxScore: 4 });
  });

  it('awards no marks for missing an answer, one extra, or none selected', () => {
    expect(gradeSubmission(multiple, [[0]])).toEqual({ score: 0, maxScore: 4 });
    expect(gradeSubmission(multiple, [[0, 1, 2]])).toEqual({ score: 0, maxScore: 4 });
    expect(gradeSubmission(multiple, [null])).toEqual({ score: 0, maxScore: 4 });
    expect(gradeSubmission(multiple, [[]])).toEqual({ score: 0, maxScore: 4 });
  });

  it('awards no marks for wrong submitted shapes', () => {
    expect(gradeSubmission(multiple, [0])).toEqual({ score: 0, maxScore: 4 });
    expect(gradeSubmission(multiple, [['0', 2]])).toEqual({ score: 0, maxScore: 4 });
    expect(gradeSubmission(multiple, [[0.5, 2]])).toEqual({ score: 0, maxScore: 4 });
  });
});

describe('attendanceMarks', () => {
  it('gives full marks inside the 30 minute buffer, edge included', () => {
    expect(attendanceMarks(10, 0)).toBe(10);
    expect(attendanceMarks(10, 30)).toBe(10);
  });

  it('takes 10% of max marks for each started 10 minutes past the buffer', () => {
    expect(attendanceMarks(10, 31)).toBe(9);
    expect(attendanceMarks(10, 40)).toBe(9);
    expect(attendanceMarks(10, 41)).toBe(8);
    expect(attendanceMarks(15, 45)).toBe(12);
  });

  it('never goes below 0', () => {
    expect(attendanceMarks(10, 130)).toBe(0);
    expect(attendanceMarks(10, 600)).toBe(0);
  });
});
