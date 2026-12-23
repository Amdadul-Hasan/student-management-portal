import type { Question } from '../types/exam';

export type RawQuestion = {
  type?: Question['type'];
  question: string;
  options: string[];
  answer?: number;
  answers?: number[];
  marks: number;
};

// Fills in type: 'single' on questions that omit type (legacy DB rows or API payloads).
export function normalizeQuestions(questions: readonly RawQuestion[]): Question[] {
  return questions.map((q) => ({ ...q, type: q.type ?? 'single' })) as Question[];
}

// Parses stored exam questions JSON and defaults legacy questions without a type to 'single'.
export function parseQuestions(json: string): Question[] {
  return normalizeQuestions(JSON.parse(json));
}
