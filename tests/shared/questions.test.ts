import { describe, expect, it } from 'vitest';
import { normalizeQuestions, parseQuestions } from 'portal-shared';

describe('parseQuestions', () => {
  it('fills in type "single" when missing on legacy questions', () => {
    const json = JSON.stringify([
      { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
      { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
    ]);

    expect(parseQuestions(json)).toEqual([
      { type: 'single', question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
      { type: 'single', question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
    ]);
  });

  it('keeps an existing type "single" and handles mixed arrays', () => {
    const json = JSON.stringify([
      { type: 'single', question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
      { question: 'Q2', options: ['C', 'D'], answer: 1, marks: 1 },
    ]);

    expect(parseQuestions(json)).toEqual([
      { type: 'single', question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
      { type: 'single', question: 'Q2', options: ['C', 'D'], answer: 1, marks: 1 },
    ]);
  });

  it('preserves extra fields and untrimmed text', () => {
    const json = JSON.stringify([{ question: ' Q1 ', options: ['A', ''], answer: 1, marks: 1.5, note: 'extra' }]);

    expect(parseQuestions(json)).toEqual([
      { type: 'single', question: ' Q1 ', options: ['A', ''], answer: 1, marks: 1.5, note: 'extra' },
    ]);
  });

  it('handles an empty array and throws on invalid JSON', () => {
    expect(parseQuestions('[]')).toEqual([]);
    expect(() => parseQuestions('not json')).toThrow();
  });
});

describe('normalizeQuestions', () => {
  it('defaults missing type to "single", keeps explicit "single", and preserves extra fields', () => {
    const input = [
      { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
      { type: 'single' as const, question: 'Q2', options: ['C', 'D'], answer: 1, marks: 3, note: 'extra' },
    ];

    expect(normalizeQuestions(input)).toEqual([
      { type: 'single', question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
      { type: 'single', question: 'Q2', options: ['C', 'D'], answer: 1, marks: 3, note: 'extra' },
    ]);
  });
});
