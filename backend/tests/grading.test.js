const test = require('node:test');
const assert = require('node:assert/strict');
const { validateQuestions, gradeSubmission } = require('../src/lib/grading');

test('validateQuestions accepts a well-formed question set', () => {
  const result = validateQuestions([
    { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
  ]);
  assert.equal(result.valid, true);
});

test('validateQuestions rejects an empty array', () => {
  const result = validateQuestions([]);
  assert.equal(result.valid, false);
});

test('validateQuestions rejects a question missing options', () => {
  const result = validateQuestions([{ question: 'Q1', answer: 0, marks: 2 }]);
  assert.equal(result.valid, false);
  assert.match(result.error, /options/);
});

test('validateQuestions rejects an out-of-range answer index', () => {
  const result = validateQuestions([{ question: 'Q1', options: ['A', 'B'], answer: 5, marks: 2 }]);
  assert.equal(result.valid, false);
});

test('validateQuestions rejects non-positive marks', () => {
  const result = validateQuestions([{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 0 }]);
  assert.equal(result.valid, false);
});

test('gradeSubmission awards full marks for correct answers only', () => {
  const questions = [
    { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
    { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
  ];
  const { score, maxScore } = gradeSubmission(questions, [0, 2]);
  assert.equal(score, 5);
  assert.equal(maxScore, 5);
});

test('gradeSubmission gives zero credit for wrong or missing answers', () => {
  const questions = [
    { question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 },
    { question: 'Q2', options: ['A', 'B', 'C'], answer: 2, marks: 3 },
  ];
  const { score, maxScore } = gradeSubmission(questions, [1]);
  assert.equal(score, 0);
  assert.equal(maxScore, 5);
});

test('gradeSubmission handles a completely empty answers array', () => {
  const questions = [{ question: 'Q1', options: ['A', 'B'], answer: 0, marks: 2 }];
  const { score, maxScore } = gradeSubmission(questions, []);
  assert.equal(score, 0);
  assert.equal(maxScore, 2);
});
