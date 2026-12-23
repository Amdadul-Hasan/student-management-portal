import type { Question } from '../types/exam';

// answers[i] is the chosen option index or index list for question i; missing/wrong answers score 0.
export function gradeSubmission(
  questions: Question[],
  answers: unknown,
): { score: number; maxScore: number } {
  let score = 0;
  let maxScore = 0;

  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    maxScore += question.marks;
    const given = Array.isArray(answers) ? answers[i] : undefined;

    if (question.type === 'single') {
      if (given === question.answer) {
        score += question.marks;
      }

      continue;
    }

    if (!Array.isArray(given) || !given.every((index) => typeof index === 'number' && Number.isInteger(index))) continue;

    const selected = new Set(given);
    const correct = new Set(question.answers);

    if (selected.size !== correct.size) continue;

    if ([...correct].every((index) => selected.has(index))) {
      score += question.marks;
    }
  }

  return { score, maxScore };
}

export const LATE_BUFFER_MINUTES = 30;
export const LATE_STEP_MINUTES = 10;
export const LATE_STEP_PENALTY = 0.1;

// Marks for marking attendance minutesAfterStart minutes after the session began.
// Inside the buffer: full marks. After it, every started 10 minutes of lateness costs 10% of maxMarks, down to 0.
export function attendanceMarks(maxMarks: number, minutesAfterStart: number): number {
  const lateMinutes = minutesAfterStart - LATE_BUFFER_MINUTES;

  if (lateMinutes <= 0) return maxMarks;

  const steps = Math.ceil(lateMinutes / LATE_STEP_MINUTES);

  return Math.max(0, Math.round(maxMarks * (1 - steps * LATE_STEP_PENALTY) * 100) / 100);
}
