import { describe, expect, it } from 'vitest';
import { checkpointMaxTotal } from 'portal-shared';

describe('checkpointMaxTotal', () => {
  it('returns 0 for an empty rubric', () => {
    expect(checkpointMaxTotal([])).toBe(0);
  });

  it('returns the max marks of a single item', () => {
    expect(checkpointMaxTotal([{ max_marks: 5 }])).toBe(5);
  });

  it('adds up the max marks of every item', () => {
    expect(checkpointMaxTotal([{ max_marks: 5 }, { max_marks: 3 }, { max_marks: 2 }])).toBe(10);
  });

  it('keeps half marks', () => {
    expect(checkpointMaxTotal([{ max_marks: 1.5 }, { max_marks: 2 }])).toBe(3.5);
  });
});
