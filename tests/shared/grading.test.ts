import { describe, expect, it } from 'vitest';
import { gradeSubmission, type Question } from 'portal-shared';

const questions: Question[] = [
  { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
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
    expect(gradeSubmission([{ question: 'Q', options: ['A', 'B'], answer: 1, marks: 1.5 }], [1])).toEqual({
      score: 1.5,
      maxScore: 1.5,
    });
    expect(gradeSubmission([], [0])).toEqual({ score: 0, maxScore: 0 });
  });
});
