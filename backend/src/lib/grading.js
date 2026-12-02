function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return { valid: false, error: 'questions must be a non-empty array' };
  }
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q || typeof q.question !== 'string' || q.question.trim() === '') {
      return { valid: false, error: `Question ${i}: "question" must be a non-empty string` };
    }
    if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every((o) => typeof o === 'string')) {
      return { valid: false, error: `Question ${i}: "options" must be an array of at least 2 strings` };
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
      return { valid: false, error: `Question ${i}: "answer" must be a valid option index` };
    }
    if (typeof q.marks !== 'number' || q.marks <= 0) {
      return { valid: false, error: `Question ${i}: "marks" must be a positive number` };
    }
  }
  return { valid: true };
}

function gradeSubmission(questions, answers) {
  let score = 0;
  let maxScore = 0;
  for (let i = 0; i < questions.length; i++) {
    maxScore += questions[i].marks;
    const given = Array.isArray(answers) ? answers[i] : undefined;
    if (given === questions[i].answer) {
      score += questions[i].marks;
    }
  }
  return { score, maxScore };
}

module.exports = { validateQuestions, gradeSubmission };
