import type { Question } from '../types/exam';

// answers[i] is the chosen option index for question i; missing/wrong answers score 0.
export function gradeSubmission(
  questions: Question[],
  answers: unknown,
): { score: number; maxScore: number } {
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
